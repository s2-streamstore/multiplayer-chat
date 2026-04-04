'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Message } from './ai-chat-wrapper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Plus, Copy, Check, CheckCheck } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useRouter } from 'next/navigation';

interface ChatInterfaceProps {
  messages: Message[];
  onSendMessage: (content: string) => void;
  isConnected: boolean;
  sessionId?: string;
  isRateLimited?: boolean;
}

export function ChatInterface({
  messages,
  onSendMessage,
  isConnected,
  sessionId,
  isRateLimited = false,
}: ChatInterfaceProps) {
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Generate consistent colors for each userId
  const userColors = useMemo(() => {
    const colors = [
      'text-blue-500',
      'text-purple-500',
      'text-pink-500',
      'text-green-500',
      'text-orange-500',
      'text-cyan-500',
      'text-indigo-500',
      'text-violet-500',
      'text-teal-500',
      'text-amber-500',
    ];

    const colorMap = new Map<string, string>();
    messages.forEach((msg) => {
      if (msg.role === 'user' && msg.userId && !colorMap.has(msg.userId)) {
        // Generate consistent index from userId
        const hash = msg.userId.split('').reduce((acc, char) => {
          return char.charCodeAt(0) + ((acc << 5) - acc);
        }, 0);
        const colorIndex = Math.abs(hash) % colors.length;
        colorMap.set(msg.userId, colors[colorIndex]);
      }
    });

    return colorMap;
  }, [messages]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy URL:', err);
    }
  };

  // Auto-scroll to bottom when new messages arrive (container only)
  useEffect(() => {
    const scrollContainer = messagesEndRef.current?.parentElement;
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const messageContent = input.trim();
    setInput('');

    onSendMessage(messageContent);
  };

  return (
    <div className="flex h-[500px] flex-col md:h-[600px]">
      {/* Connection Status */}
      <div className="border-b px-4 py-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div
              className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}
            />
            {sessionId && (
              <div className="text-muted-foreground">Session: {sessionId}</div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopyUrl}
              className="h-7 gap-1 text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy URL
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/')}
              className="h-7 gap-1 text-xs"
            >
              <Plus className="h-3 w-3" />
              New Chat
            </Button>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p className="mb-2 text-lg">No messages yet</p>
              <p className="text-sm">Start a conversation with the AI!</p>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex duration-200 animate-in fade-in slide-in-from-bottom-1 ${
                message.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`group relative max-w-[80%] transition-all hover:scale-[1.02] ${
                  message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                } flex items-start gap-2`}
              >
                {/* Avatar */}
                <div
                  className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold shadow-sm ${
                    message.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-gradient-to-br from-purple-500 to-pink-500 text-foreground'
                  }`}
                >
                  {message.role === 'user'
                    ? (() => {
                        const userId = message.userId || 'You';
                        // Extract capital letters or first letter of each word
                        const capitals = userId.match(/[A-Z]/g);
                        if (capitals && capitals.length >= 2) {
                          return capitals.slice(0, 2).join('');
                        }
                        // Fallback to first 2 chars
                        return userId.slice(0, 2).toUpperCase();
                      })()
                    : 'AI'}
                </div>

                {/* Message Bubble */}
                <div className="flex flex-col gap-1">
                  <div
                    className={`text-xs font-medium ${
                      message.role === 'user'
                        ? 'text-right ' +
                          (message.userId
                            ? userColors.get(message.userId) || 'text-primary'
                            : 'text-primary')
                        : 'text-left text-muted-foreground'
                    }`}
                  >
                    {message.role === 'user'
                      ? message.userId || 'You'
                      : 'AI Assistant'}
                  </div>
                  <div
                    className={`relative rounded-2xl px-4 py-2.5 shadow-sm transition-shadow hover:shadow-md ${
                      message.role === 'user'
                        ? 'rounded-tr-sm bg-primary text-primary-foreground'
                        : 'rounded-tl-sm bg-muted/80 text-foreground backdrop-blur-sm'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                        {message.content}
                      </div>
                    ) : (
                      <div className="prose-plugin prose-plugin-sm max-w-none break-words leading-relaxed dark:prose-plugin-invert">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                  <div
                    className={`flex items-center gap-1 text-[10px] text-muted-foreground/60 ${
                      message.role === 'user'
                        ? 'flex-row-reverse text-right'
                        : 'text-left'
                    }`}
                  >
                    <span>
                      {new Date(message.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {message.role === 'user' && (
                      <span className="flex items-center">
                        {message.pending ? (
                          <Check className="h-3 w-3 opacity-40" />
                        ) : (
                          <CheckCheck className="h-3 w-3 text-blue-500" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isRateLimited
                ? 'Please wait before sending...'
                : 'Type your message...'
            }
            disabled={!isConnected || isRateLimited}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={!input.trim() || !isConnected || isRateLimited}
            variant="default"
          >
            <span className="flex items-center gap-2">
              <Send className="h-4 w-4" />
              {isRateLimited ? 'Wait...' : 'Send'}
            </span>
          </Button>
        </form>
      </div>
    </div>
  );
}
