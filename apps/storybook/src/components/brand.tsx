import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * NexLedger brand mark — a teal gradient tile with a stylised ledger / skyline
 * glyph, matching the web and mobile apps.
 */
export function BrandMark({
  size = 34,
  className,
  rounded = 'rounded-[10px]',
}: {
  size?: number;
  className?: string;
  rounded?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden text-white shadow-sm shadow-teal-900/25',
        'bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-700',
        rounded,
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_25%_15%,rgba(255,255,255,0.35),transparent_55%)]" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative"
        style={{ width: size * 0.62, height: size * 0.62 }}
      >
        <path
          d="M4.5 18.5V10.2L12 5.2l7.5 5v8.3"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M8.4 18.5v-4.6M12 18.5v-6.3M15.6 18.5v-3.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M3 18.5h18" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function Brand({
  href = '/',
  subtitle = 'Docs',
  className,
}: {
  href?: string;
  subtitle?: string | null;
  className?: string;
}) {
  return (
    <Link href={href} className={cn('group inline-flex items-center gap-2.5', className)}>
      <BrandMark size={32} />
      <span className="text-[15px] font-bold tracking-tight text-slate-900">
        Nex<span className="text-teal-700">Ledger</span>
      </span>
      {subtitle ? (
        <>
          <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-600">
            {subtitle}
          </span>
        </>
      ) : null}
    </Link>
  );
}
