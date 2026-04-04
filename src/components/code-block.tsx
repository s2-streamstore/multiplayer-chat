'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { PLAYGROUND_COLORS } from '@/lib/playground-theme';

interface CodeBlockProps {
  code: string;
  language?: string;
  showCopy?: boolean;
}

export function CodeBlock({
  code,
  language = 'bash',
  showCopy = true,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderHighlightedBash = (code: string) => {
    const lines = code.split('\n');
    return lines.map((line, lineIndex) => (
      <div key={lineIndex}>{highlightBashLine(line)}</div>
    ));
  };

  const highlightBashLine = (line: string) => {
    const tokens: { type: string; value: string }[] = [];
    let currentToken = '';
    let i = 0;

    while (i < line.length) {
      const char = line[i];

      if (char === '"') {
        if (currentToken) {
          tokens.push({ type: 'text', value: currentToken });
          currentToken = '';
        }
        let quotedString = '"';
        i++;
        while (i < line.length && line[i] !== '"') {
          quotedString += line[i];
          i++;
        }
        if (i < line.length) quotedString += '"';
        tokens.push({ type: 'string', value: quotedString });
      } else if (char === ' ') {
        if (currentToken) {
          tokens.push({ type: 'text', value: currentToken });
          currentToken = '';
        }
        tokens.push({ type: 'space', value: ' ' });
      } else {
        currentToken += char;
      }
      i++;
    }

    if (currentToken) {
      tokens.push({ type: 'text', value: currentToken });
    }

    return tokens.map((token, index) => {
      if (token.type === 'string') {
        return (
          <span key={index} className={PLAYGROUND_COLORS.stream.text}>
            {token.value}
          </span>
        );
      } else if (token.type === 'text') {
        if (token.value === 'curl') {
          return (
            <span key={index} className={PLAYGROUND_COLORS.token.text}>
              {token.value}
            </span>
          );
        } else if (token.value.match(/^-[A-Za-z]+$/)) {
          return (
            <span key={index} className={PLAYGROUND_COLORS.basin.text}>
              {token.value}
            </span>
          );
        } else if (token.value.match(/^https?:\/\//)) {
          return (
            <span key={index} className={PLAYGROUND_COLORS.status.warning.text}>
              {token.value}
            </span>
          );
        } else if (token.value === '\\\\') {
          return (
            <span key={index} className={PLAYGROUND_COLORS.neutral.text.subtle}>
              {token.value}
            </span>
          );
        }
        return <span key={index}>{token.value}</span>;
      } else {
        return <span key={index}>{token.value}</span>;
      }
    });
  };

  return (
    <div className="group relative">
      <div className="overflow-x-auto rounded-lg border border-zinc-500/20 bg-zinc-500/5 p-4 backdrop-blur-sm">
        <pre className="font-mono text-xs leading-relaxed text-foreground/70">
          <code>
            {language === 'bash' || language === 'shell'
              ? renderHighlightedBash(code)
              : code}
          </code>
        </pre>
        {showCopy && (
          <button
            onClick={copyToClipboard}
            className="absolute right-2.5 top-2.5 rounded p-2 opacity-0 transition-opacity group-hover:opacity-100 dark:text-zinc-400 dark:hover:bg-zinc-700/60 dark:hover:text-zinc-200"
            title="Copy to clipboard"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
