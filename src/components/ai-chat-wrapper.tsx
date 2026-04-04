'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import { ChatInterface } from './chat-interface';
import { S2 } from '@s2-dev/streamstore';
import { normalizeHeaders } from '@/lib/s2';

interface AiChatWrapperProps {
  sessionToken: string;
  streamName: string;
  sessionId: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  userId?: string;
  pending?: boolean;
}

export function AiChatWrapper({
  sessionToken,
  streamName,
  sessionId,
}: AiChatWrapperProps) {
  const [messagesVersion, setMessagesVersion] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const s2Ref = useRef<S2 | null>(null);
  const lastSeqNumRef = useRef<number | null>(null);
  const messagesMapRef = useRef<Map<string, Message>>(new Map());
  const [optimisticMessages, setOptimisticMessages] = useState<
    Map<string, Message>
  >(new Map());
  const lastMessageTimeRef = useRef<number>(0);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const generateUserId = () => {
    const adjectives = [
      'Swift',
      'Bright',
      'Bold',
      'Calm',
      'Wise',
      'Quick',
      'Clever',
      'Noble',
      'Brave',
      'Kind',
      'Happy',
      'Lucky',
      'Cosmic',
      'Silver',
      'Golden',
    ];
    const nouns = [
      'Fox',
      'Eagle',
      'Wolf',
      'Bear',
      'Tiger',
      'Dragon',
      'Phoenix',
      'Falcon',
      'Raven',
      'Hawk',
      'Panda',
      'Otter',
      'Lynx',
      'Owl',
      'Swan',
    ];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 100);
    return `${adj}${noun}${num}`;
  };
  const userIdRef = useRef<string>(generateUserId());

  useEffect(() => {
    let mounted = true;

    const initializeSync = async () => {
      const s2 = new S2({ accessToken: sessionToken });
      s2Ref.current = s2;

      try {
        const basin = s2.basin(process.env.NEXT_PUBLIC_S2_BASIN!);
        const stream = basin.stream(streamName);
        const result = await stream.readSession(
          {
            start: { from: { seqNum: 0 } },
          },
          { as: 'string' }
        );

        setIsConnected(true);

        if (Symbol.asyncIterator in result) {
          for await (const record of result) {
            if (!mounted) break;

            const seqNum = record.seqNum || 0;
            lastSeqNumRef.current = seqNum;

            const headers = normalizeHeaders(record.headers);
            const contentType = headers['content-type'];

            if (contentType === 'chat-message' && record.body) {
              try {
                const message: Message = JSON.parse(record.body);

                messagesMapRef.current.set(message.id, {
                  ...message,
                  pending: false,
                });

                if (mounted) {
                  setMessagesVersion((v) => v + 1);

                  // Remove from optimistic if it exists
                  setOptimisticMessages((prev) => {
                    if (prev.has(message.id)) {
                      const next = new Map(prev);
                      next.delete(message.id);
                      return next;
                    }
                    return prev;
                  });
                }
              } catch (error) {
                console.error('Failed to parse message:', error);
              }
            } else if (contentType === 'chat-message-update' && record.body) {
              try {
                const update: {
                  id: string;
                  content: string;
                  append?: boolean;
                } = JSON.parse(record.body);

                const existingMessage = messagesMapRef.current.get(update.id);
                if (existingMessage) {
                  const updatedMessage = {
                    ...existingMessage,
                    content: update.append
                      ? existingMessage.content + update.content
                      : update.content,
                  };
                  messagesMapRef.current.set(update.id, updatedMessage);

                  if (mounted) {
                    setMessagesVersion((v) => v + 1);
                  }
                }
              } catch (error) {
                console.error('Failed to parse message update:', error);
              }
            }
          }
        }
      } catch (error) {
        console.error('Failed to read from S2 stream:', error);
        setIsConnected(false);
      }
    };

    initializeSync();

    return () => {
      mounted = false;
    };
  }, [sessionToken, streamName]);

  const handleSendMessage = async (content: string) => {
    // Rate limiting: minimum 2 seconds between messages
    const now = Date.now();
    const timeSinceLastMessage = now - lastMessageTimeRef.current;
    const minInterval = 2000; // 2 seconds

    if (timeSinceLastMessage < minInterval) {
      setIsRateLimited(true);
      setTimeout(
        () => setIsRateLimited(false),
        minInterval - timeSinceLastMessage
      );
      return;
    }

    lastMessageTimeRef.current = now;

    const userMessage: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      role: 'user',
      content,
      timestamp: Date.now(),
      userId: userIdRef.current,
      pending: true,
    };

    // Show user message instantly (optimistic update)
    setOptimisticMessages((prev) => {
      const next = new Map(prev);
      next.set(userMessage.id, userMessage);
      return next;
    });

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          streamName,
          userMessage: {
            ...userMessage,
            pending: undefined, // Don't send pending flag to server
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get AI response');
      }

      await response.json();
    } catch (error) {
      console.error('Failed to get AI response:', error);

      // Remove failed message
      setOptimisticMessages((prev) => {
        const next = new Map(prev);
        next.delete(userMessage.id);
        return next;
      });
    }
  };

  // Merge optimistic and real messages, sorted once per state change
  const allMessages = useMemo(() => {
    const merged = new Map(optimisticMessages);
    for (const [id, msg] of messagesMapRef.current) {
      merged.set(id, msg); // Real messages override optimistic ones
    }
    return Array.from(merged.values()).sort(
      (a, b) => a.timestamp - b.timestamp
    );
  }, [messagesVersion, optimisticMessages]);

  return (
    <ChatInterface
      messages={allMessages}
      onSendMessage={handleSendMessage}
      isConnected={isConnected}
      sessionId={sessionId}
      isRateLimited={isRateLimited}
    />
  );
}
