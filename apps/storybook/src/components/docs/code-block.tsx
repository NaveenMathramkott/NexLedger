'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';

function isCommentLine(line: string): boolean {
  const t = line.trim();
  return (
    t.startsWith('--') ||
    t.startsWith('//') ||
    t.startsWith('/*') ||
    t.startsWith('*') ||
    (t.startsWith('#') && !t.startsWith('#!'))
  );
}

export function CodeBlock({
  code,
  language = 'ts',
  filename,
  showLineNumbers = false,
  caption,
  className,
}: {
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  caption?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => code.replace(/\n$/, '').split('\n'), [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Clipboard may be unavailable in insecure contexts. */
    }
  };

  const shell = language === 'bash' || language === 'sh' || language === 'env';

  return (
    <figure className={cn('my-6', className)}>
      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0a1c26] shadow-[0_8px_24px_-12px_rgba(10,28,38,0.45)]">
        <div className="flex items-center gap-2 border-b border-slate-700/50 bg-[#0d2430] px-3.5 py-2">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-rose-400/70" />
            <span className="size-2.5 rounded-full bg-amber-400/70" />
            <span className="size-2.5 rounded-full bg-emerald-400/70" />
          </span>
          <span className="ml-1.5 flex min-w-0 items-center gap-1.5 truncate font-mono text-[11.5px] font-medium text-slate-300">
            {shell ? <Terminal className="size-3.5 shrink-0 text-teal-300" /> : <FileCode2 className="size-3.5 shrink-0 text-teal-300" />}
            <span className="truncate">{filename ?? (shell ? 'terminal' : language)}</span>
          </span>
          {filename ? (
            <span className="ml-auto hidden rounded border border-slate-700/70 px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-slate-400 sm:inline">
              {language}
            </span>
          ) : null}
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? 'Copied' : 'Copy code'}
            title={copied ? 'Copied' : 'Copy code'}
            className={cn(
              'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-700/50 hover:text-slate-100',
              filename ? '' : 'ml-auto',
              copied && 'text-emerald-300',
            )}
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </button>
        </div>
        <pre className="overflow-x-auto px-4 py-3.5 text-[12.5px] leading-[1.7] text-slate-200">
          <code className="font-mono">
            {lines.map((line, i) => (
              <span key={i} className="flex">
                {showLineNumbers ? (
                  <span className="mr-4 inline-block w-6 shrink-0 select-none text-right text-slate-600" aria-hidden="true">
                    {i + 1}
                  </span>
                ) : null}
                <span
                  className={cn(
                    'min-w-0 whitespace-pre',
                    isCommentLine(line) ? 'text-slate-500' : '',
                    line.trim() === '' ? 'h-[1.7em]' : '',
                  )}
                >
                  {line || ' '}
                </span>
              </span>
            ))}
          </code>
        </pre>
      </div>
      {caption ? (
        <figcaption className="mt-2 px-1 text-[12px] leading-relaxed text-slate-400">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
