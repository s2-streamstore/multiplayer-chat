import { v4 as uuidv4 } from 'uuid';
import { redirect } from 'next/navigation';

import { AiChatWrapper } from '@/components/ai-chat-wrapper';
import StreamDetails from '@/components/stream-details';
import ApiExamples from '@/components/api-examples';
import { getS2 } from '@/lib/s2';

export interface ChatSession {
  token: string;
  streamName: string;
  sessionId: string;
}

async function createChatSession(searchParams: {
  [key: string]: string | string[] | undefined;
}): Promise<ChatSession> {
  // Check if token and stream are provided via URL parameters
  const paramToken =
    typeof searchParams.token === 'string' ? searchParams.token : undefined;
  const paramStream =
    typeof searchParams.stream === 'string' ? searchParams.stream : undefined;

  if (paramToken && paramStream) {
    console.log(`Using provided token and stream: ${paramStream}`);
    const sessionIdMatch = paramStream.match(/^ai-chat\/(.+)$/);
    const sessionId = sessionIdMatch ? sessionIdMatch[1] : 'provided-stream';

    return {
      token: paramToken,
      streamName: paramStream,
      sessionId,
    };
  }

  try {
    // Generate unique session ID and stream name
    const fullSessionId = uuidv4();
    const sessionId = fullSessionId.split('-')[0];
    const streamName = `ai-chat/${sessionId}`;

    const s2 = getS2();

    // Create the session stream with 10-day retention policy
    console.log(`Creating AI chat stream: ${streamName}`);
    const basin = s2.basin(process.env.NEXT_PUBLIC_S2_BASIN!);
    await basin.streams.create({
      stream: streamName,
      config: {
        retentionPolicy: {
          ageSecs: 3600 * 24 * 10,
        },
      },
    });

    const tokenResponse = await s2.accessTokens.issue({
      id: `ai-chat-${fullSessionId}`,
      scope: {
        basins: { exact: process.env.NEXT_PUBLIC_S2_BASIN! },
        streams: { exact: streamName },
        ops: ['read', 'check-tail'],
      },
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    console.log(
      `S2 SDK: Successfully created AI chat session ${sessionId} with token`
    );
    return {
      token: tokenResponse.accessToken,
      streamName,
      sessionId,
    };
  } catch (error) {
    console.error('Failed to create AI chat session:', error);
    const fallbackSessionId = `fallback-${Date.now()}`;
    return {
      token: 'dev-placeholder-token-' + Date.now(),
      streamName: `ai-chat/${fallbackSessionId}`,
      sessionId: fallbackSessionId,
    };
  }
}

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Page({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;

  const paramToken =
    typeof resolvedParams.token === 'string' ? resolvedParams.token : undefined;
  const paramStream =
    typeof resolvedParams.stream === 'string'
      ? resolvedParams.stream
      : undefined;

  // If no parameters provided, create a new session and redirect
  if (!paramToken || !paramStream) {
    const session = await createChatSession(resolvedParams);

    redirect(
      `/?token=${encodeURIComponent(session.token)}&stream=${encodeURIComponent(session.streamName)}`
    );
  }

  // Use the parameters to create session
  const session = await createChatSession(resolvedParams);

  return (
    <>
      <div className="mb-12 flex flex-col items-center text-center">
        <h1 className="my-6 max-w-[640px] text-4xl font-semibold tracking-tight lg:text-6xl">
          Multiplayer AI Chat
        </h1>
        <p className="mb-8 max-w-xl text-muted-foreground lg:text-xl">
          Chat with AI and see messages sync in real-time across tabs and
          devices.
        </p>
      </div>

      <div className="relative space-y-8">
        {/* Stream Details */}
        <StreamDetails streamName={session.streamName} token={session.token} />

        {/* Chat Interface */}
        <div className="relative overflow-hidden rounded-lg border dark:border-zinc-800/50 dark:bg-zinc-900/60">
          <AiChatWrapper
            sessionToken={session.token}
            streamName={session.streamName}
            sessionId={session.sessionId}
          />
        </div>

        {/* API Examples */}
        <ApiExamples streamName={session.streamName} token={session.token} />
      </div>
    </>
  );
}
