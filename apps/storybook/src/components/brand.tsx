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
