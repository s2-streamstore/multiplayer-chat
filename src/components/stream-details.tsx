'use client';

import { useState } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { PLAYGROUND_COLORS } from '@/lib/playground-theme';
import { useIsMobile } from '@/hooks/use-mobile';

interface StreamDetailsProps {
  streamName: string;
  token: string;
}

interface MobileTooltipProps {
  content: string;
  children: React.ReactNode;
  className?: string;
}

function MobileTooltip({ content, children, className }: MobileTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isMobile = useIsMobile();

  if (!isMobile) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={className}>{children}</span>
        </TooltipTrigger>
        <TooltipContent className="font-sans text-sm font-normal">
          {content}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <span className="relative inline-block">
      <span
        className={`${className} ${isOpen ? 'relative z-10' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {children}
      </span>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-0" onClick={() => setIsOpen(false)} />
          <div className="absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-xs -translate-x-1/2 rounded border px-3 py-2 font-sans text-xs font-normal shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
            {content}
            <div className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-zinc-700" />
          </div>
        </>
      )}
    </span>
  );
}

export default function StreamDetails({
  streamName,
  token,
}: StreamDetailsProps) {
  const isMobile = useIsMobile();

  return (
    <TooltipProvider delayDuration={isMobile ? 0 : 500}>
      <div className="flex flex-col gap-4 rounded-lg border p-4 text-sm dark:border-zinc-800/50 dark:bg-zinc-900/60 lg:flex-row lg:gap-2">
        <div className="flex flex-1 flex-col justify-between lg:border-r lg:pr-2">
          <p className="mb-1 text-xs dark:text-zinc-300">URI</p>
          <span className="text-xs">
            <span className="dark:text-zinc-400">s2://</span>
            <MobileTooltip
              content="Basin"
              className={`cursor-help rounded px-1 py-0.5 dark:bg-zinc-500/20 ${PLAYGROUND_COLORS.basin.text} transition-colors ${PLAYGROUND_COLORS.basin.background} ${PLAYGROUND_COLORS.basin.hover}`}
            >
              {process.env.NEXT_PUBLIC_S2_BASIN}
            </MobileTooltip>
            <span className="dark:text-zinc-400">/</span>
            <MobileTooltip
              content="Stream"
              className={`cursor-help rounded px-1 py-0.5 dark:bg-zinc-500/20 ${PLAYGROUND_COLORS.stream.text} transition-colors ${PLAYGROUND_COLORS.stream.background} ${PLAYGROUND_COLORS.stream.hover}`}
            >
              {streamName}
            </MobileTooltip>
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-between lg:border-r lg:pr-2">
          <p className="mb-1 text-xs dark:text-zinc-300">Access token</p>
          <code className="break-all text-xs">
            <MobileTooltip
              content="Read-only access to this stream, valid for 30 days"
              className={`cursor-help rounded px-1 py-0.5 dark:bg-zinc-500/20 ${PLAYGROUND_COLORS.token.text} transition-colors ${PLAYGROUND_COLORS.token.background} ${PLAYGROUND_COLORS.token.hover}`}
            >
              {token}
            </MobileTooltip>
          </code>
        </div>
        <div className="flex flex-1 flex-col justify-between">
          <p className="mb-1 text-xs dark:text-zinc-300">Retention period</p>
          <div>
            <MobileTooltip
              content="Messages more than 10 days old are automatically deleted"
              className="inline-block cursor-help rounded px-1 py-0.5 text-xs text-yellow-400 transition-colors hover:bg-yellow-500/20 hover:text-yellow-300 dark:bg-zinc-500/20"
            >
              10 days
            </MobileTooltip>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
