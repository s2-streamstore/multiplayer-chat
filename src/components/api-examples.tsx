'use client';
import { CodeBlock } from '@/components/code-block';
import { useState } from 'react';
import clsx from 'clsx';
import { PLAYGROUND_COLORS } from '@/lib/playground-theme';
import { shellQuote } from '@/lib/shell';

export default function ApiExamples({
  streamName,
  token,
}: {
  streamName: string;
  token: string;
}) {
  const [open, setOpen] = useState<'streaming'>('streaming');
  const authorizationHeader = shellQuote(`Authorization: Bearer ${token}`);

  return (
    <div className="space-y-3 bg-gradient-to-t from-background from-50% to-transparent pb-3">
      <div className="mb-4 flex flex-col gap-4">
        <h2 className="text-xl font-semibold dark:text-zinc-200">
          Connect to the Stream
        </h2>

        <p className="dark:text-zinc-400">
          Use the{' '}
          <a
            href="https://s2.dev/docs/rest/records/overview"
            className={`${PLAYGROUND_COLORS.link.text} transition-colors ${PLAYGROUND_COLORS.link.hover}`}
          >
            REST API
          </a>{' '}
          to read the chat messages in real-time.
        </p>
      </div>
      <div className="flex gap-3">
        <button
          className={clsx(
            'flex w-full flex-col space-y-1 rounded-sm border bg-background p-3 text-left transition-colors',
            open === 'streaming' ? 'dark:bg-zinc-900' : ''
          )}
          onClick={() => setOpen('streaming')}
        >
          <p className="text-sm font-medium dark:text-zinc-200">
            SSE Tailing Read
          </p>
          <p className="hidden text-xs dark:text-zinc-500 sm:block">
            Stream all chat messages in real-time using Server-Sent Events.
          </p>
        </button>
      </div>
      {open === 'streaming' && (
        <CodeBlock
          language="bash"
          code={`curl -G \\
  -H ${authorizationHeader} \\
  -H "Accept: text/event-stream" \\
  --data-urlencode "seq_num=0" \\
  "https://${process.env.NEXT_PUBLIC_S2_BASIN}.b.aws.s2.dev/v1/streams/${encodeURIComponent(streamName)}/records"`}
        />
      )}
    </div>
  );
}
