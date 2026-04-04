import { anthropic } from '@ai-sdk/anthropic';
import { streamText } from 'ai';
import { after } from 'next/server';
import { AppendRecord, AppendInput } from '@s2-dev/streamstore';
import { getS2, normalizeHeaders } from '@/lib/s2';

export const runtime = 'nodejs';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  userId?: string;
}

interface AppendRequest {
  streamName: string;
  userMessage: Message;
}

export async function POST(req: Request) {
  try {
    const { streamName, userMessage }: AppendRequest = await req.json();

    if (!streamName || !streamName.startsWith('ai-chat/')) {
      return new Response(
        JSON.stringify({
          error: 'Invalid stream name',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    if (!userMessage || !userMessage.content?.trim()) {
      return new Response(
        JSON.stringify({
          error: 'User message required',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    if (userMessage.role !== 'user') {
      return new Response(
        JSON.stringify({
          error: 'Invalid role',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const s2 = getS2();

    // Create assistant message placeholder
    const assistantMessage: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    };

    // Append both user message and empty assistant message to S2
    const basin = s2.basin(process.env.NEXT_PUBLIC_S2_BASIN!);
    const stream = basin.stream(streamName);
    await stream.append(
      AppendInput.create([
        AppendRecord.string({
          body: JSON.stringify(userMessage),
          headers: [
            ['content-type', 'chat-message'],
            ['timestamp', userMessage.timestamp.toString()],
            ['message-id', userMessage.id],
          ],
        }),
        AppendRecord.string({
          body: JSON.stringify(assistantMessage),
          headers: [
            ['content-type', 'chat-message'],
            ['timestamp', assistantMessage.timestamp.toString()],
            ['message-id', assistantMessage.id],
          ],
        }),
      ])
    );

    // Read conversation history using tailOffset (simpler and more reliable)
    const historyResult = await stream.read(
      {
        start: { from: { tailOffset: 500 } },
      },
      { as: 'string' }
    );

    const conversationMap = new Map<string, Message>();

    if ('records' in historyResult && historyResult.records) {
      for (const record of historyResult.records) {
        const headers = normalizeHeaders(record.headers);
        const contentType = headers['content-type'];

        if (contentType === 'chat-message' && record.body) {
          try {
            const message: Message = JSON.parse(record.body);
            conversationMap.set(message.id, message);
          } catch {
            // Ignore parse errors
          }
        }
      }
    }

    const formattedMessages = Array.from(conversationMap.values())
      .filter((msg) => msg.content.trim() !== '') // Filter out empty messages
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

    if (formattedMessages.length === 0) {
      return new Response(
        JSON.stringify({
          error: 'No conversation history found',
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const result = streamText({
      model: anthropic('claude-sonnet-4-5'),
      messages: formattedMessages,
      system: `You are a helpful AI assistant. Keep your responses concise and friendly.

You are being deployed in the context of a demo to showcase a multiplayer chat application, meaning the inputs you receive might be coming from multiple users in a shared chat room.

This application is built using s2.dev streams. Users will be interacting with you via the s2.dev website, and it will be clear that the chat interface with you is primarily to showcase the multiplayer capability of the chat.

If anyone asks, you can suggest that they try opening the same chat session in multiple browsers, or even on multiple devices (for example, on a computer and phone). All inputs, as well as your outputs, should be completely in sync across these different sessions.

Here is a bit about s2.dev:

s2.dev is the S3 for streams.

s2.dev is also simply known as S2 or s2. S2 stands for "stream store". The founders are Shikhar, Dwarak, and Stephen, and the company is going through the F25 batch of Y Combinator.

Many of the most important features in products we love are powered by streaming data, from frontend UIs that go brrr with real-time updates, to backends that need to store and process massive flows of events. But building these sorts of real-time systems is really hard.

We're turning streams into a cloud storage primitive – just as object storage did for static files.

S2 is a completely serverless datastore, offering unlimited streams and configurable (even bottomless) data retention. Streams can be appended to and followed in real-time, and since all writes are durable, you can also read from anywhere in a stream's history, indexed by sequence number or timestamp.

We basically took the core abstraction of Kafka – the log – gave it a URI, and brought it online with a new dead simple API. And none of the bloat.

We built large-scale ML infra at Etsy and Meta, and always felt the lack of a system like S2. Serverless infra for data at rest has been seamless for a long time (S3 launched 20 years ago!) – but the ecosystem around streaming data, in comparison, felt stuck in the stone age.

When we first launched, we thought S2 would be most attractive to people already using streaming platforms – but we've found that it resonates much more with builders who never would have reached for them in the first place. We stand out on dimensions that are completely off the map for these systems: like the ability to have unlimited streams, and to make them directly accessible over REST.

S2 radically simplifies streaming

If you are dealing with a high-cardinality of data sources – for example, code execution sandboxes, IoT devices – S2 is a great fit. Streams can be created on-demand in milliseconds and followed in real-time. You don't have to buffer or batch data at all, just pipe into S2.

We recently supercharged read scalability to handle massive fanouts (and open sourced the tech powering it: https://cachey.dev). You can broadcast a real-time feed with S2 such as market data without building any infra – publishing is just a matter of POST'ing to a stream's URL.

Shared streams are exactly what you need for sync too. We can help you ship an amazing real-time experience, such as multiplayer AI chat – with S2, you can vibe code this into your existing chat in minutes – even ChatGPT doesn't give you multiplayer.
`,
    });

    after(async () => {
      let buffer = '';
      let fullContent = '';
      let lastSendTime = Date.now();
      const BATCH_INTERVAL_MS = 150;

      try {
        for await (const chunk of result.textStream) {
          buffer += chunk;
          fullContent += chunk;

          const now = Date.now();
          if (now - lastSendTime >= BATCH_INTERVAL_MS && buffer.length > 0) {
            await stream.append(
              AppendInput.create([
                AppendRecord.string({
                  body: JSON.stringify({
                    id: assistantMessage.id,
                    content: buffer,
                    append: true,
                  }),
                  headers: [
                    ['content-type', 'chat-message-update'],
                    ['message-id', assistantMessage.id],
                  ],
                }),
              ])
            );
            buffer = '';
            lastSendTime = now;
          }
        }

        if (buffer.length > 0) {
          await stream.append(
            AppendInput.create([
              AppendRecord.string({
                body: JSON.stringify({
                  id: assistantMessage.id,
                  content: buffer,
                  append: true,
                }),
                headers: [
                  ['content-type', 'chat-message-update'],
                  ['message-id', assistantMessage.id],
                ],
              }),
            ])
          );
        }

        // Append final complete message so history reconstruction works
        await stream.append(
          AppendInput.create([
            AppendRecord.string({
              body: JSON.stringify({
                ...assistantMessage,
                content: fullContent,
              }),
              headers: [
                ['content-type', 'chat-message'],
                ['timestamp', assistantMessage.timestamp.toString()],
                ['message-id', assistantMessage.id],
              ],
            }),
          ])
        );
      } catch (streamError) {
        console.error('Failed to stream to S2:', streamError);
      }
    });

    return new Response(
      JSON.stringify({ success: true, messageId: assistantMessage.id }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('AI Chat API error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to process AI request',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
