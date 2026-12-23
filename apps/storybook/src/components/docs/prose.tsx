import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  Info,
  Lightbulb,
  StickyNote,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* --------------------------------- Text ---------------------------------- */

export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[17px] leading-[1.75] text-slate-600', className)}>{children}</p>;
}

export function P({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('my-4 text-[14.5px] leading-[1.75] text-slate-600', className)}>{children}</p>;
}

export function H2({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        'heading-anchor group mt-12 mb-4 border-b border-slate-200/80 pb-3 text-[22px] font-semibold tracking-tight text-slate-900 first:mt-0',
        className,
      )}
    >
      {children}
      <a href={`#${id}`} className="hash" aria-label="Link to this section">
        #
      </a>
    </h2>
  );
}

export function H3({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h3
      id={id}
      className={cn(
        'heading-anchor group mt-8 mb-2.5 text-[16.5px] font-semibold tracking-tight text-slate-900',
        className,
      )}
    >
      {children}
      {id ? (
        <a href={`#${id}`} className="hash" aria-label="Link to this section">
          #
        </a>
      ) : null}
    </h3>
  );
}

export function Code({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <code
      className={cn(
        'rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[0.82em] font-medium text-teal-800',
        className,
      )}
    >
      {children}
    </code>
  );
}

export function List({
  items,
  ordered = false,
  className,
}: {
  items: ReactNode[];
  ordered?: boolean;
  className?: string;
}) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={cn('my-4 space-y-2.5 pl-1 text-[14.5px] leading-[1.7] text-slate-600', className)}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          {ordered ? (
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-[11px] font-bold text-teal-700 ring-1 ring-teal-600/15">
              {i + 1}
            </span>
          ) : (
            <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-teal-500" aria-hidden="true" />
          )}
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </Tag>
  );
}

/* -------------------------------- Callout -------------------------------- */

type CalloutType = 'info' | 'tip' | 'warning' | 'success' | 'note';

const CALLOUT_STYLES: Record<
  CalloutType,
  { wrap: string; icon: string; title: string; Icon: LucideIcon; defaultTitle: string }
> = {
  info: {
    wrap: 'border-sky-200 bg-sky-50/70',
    icon: 'bg-sky-100 text-sky-700',
    title: 'text-sky-900',
    Icon: Info,
    defaultTitle: 'Good to know',
  },
  tip: {
    wrap: 'border-teal-200 bg-teal-50/70',
    icon: 'bg-teal-100 text-teal-700',
    title: 'text-teal-900',
    Icon: Lightbulb,
    defaultTitle: 'Tip',
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50/80',
    icon: 'bg-amber-100 text-amber-700',
    title: 'text-amber-900',
    Icon: TriangleAlert,
    defaultTitle: 'Watch out',
  },
  success: {
    wrap: 'border-emerald-200 bg-emerald-50/70',
    icon: 'bg-emerald-100 text-emerald-700',
    title: 'text-emerald-900',
    Icon: CircleCheck,
    defaultTitle: 'Why it works',
  },
  note: {
    wrap: 'border-slate-200 bg-slate-50',
    icon: 'bg-white text-slate-600 ring-1 ring-slate-200',
    title: 'text-slate-900',
    Icon: StickyNote,
    defaultTitle: 'Note',
  },
};

export function Callout({
  type = 'info',
  title,
  children,
}: {
  type?: CalloutType;
  title?: ReactNode;
  children: ReactNode;
}) {
  const style = CALLOUT_STYLES[type];
  const Icon = style.Icon;
  return (
    <div className={cn('my-6 flex gap-3.5 rounded-xl border p-4 sm:p-5', style.wrap)}>
      <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg', style.icon)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('text-[13.5px] font-semibold', style.title)}>{title ?? style.defaultTitle}</p>
        <div className="mt-1 space-y-2 text-[13.5px] leading-[1.7] text-slate-600 [&_code]:text-[0.85em] [&_a]:font-medium [&_a]:text-teal-700 [&_a]:underline [&_a]:underline-offset-2">
          {children}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Steps --------------------------------- */

export function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="steps my-7 space-y-8 pl-12">{children}</ol>
  );
}

export function Step({
  title,
  children,
  meta,
}: {
  title: ReactNode;
  children: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <li className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h4>
        {meta ? (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-500">
            {meta}
          </span>
        ) : null}
      </div>
      <div className="mt-2 space-y-3 text-[14px] leading-[1.72] text-slate-600">{children}</div>
    </li>
  );
}

/* --------------------------------- Table --------------------------------- */

export function Table({
  columns,
  rows,
  caption,
  minWidthClass = 'min-w-[640px]',
}: {
  columns: ReactNode[];
  rows: ReactNode[][];
  caption?: ReactNode;
  minWidthClass?: string;
}) {
  return (
    <figure className="my-6">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,27,45,0.04)]">
        <table className={cn('w-full border-collapse text-left text-[13.5px]', minWidthClass)}>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              {columns.map((col, i) => (
                <th
                  key={i}
                  scope="col"
                  className="whitespace-nowrap px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-500"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50/60">
                {row.map((cell, c) => (
                  <td
                    key={c}
                    className={cn(
                      'px-4 py-3 align-top leading-[1.6] text-slate-600',
                      c === 0 && 'font-medium text-slate-800',
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption ? (
        <figcaption className="mt-2 px-1 text-[12px] leading-relaxed text-slate-400">{caption}</figcaption>
      ) : null}
    </figure>
  );
}

/* ---------------------------- Badges & Cards ----------------------------- */

const PILL_TONES = {
  teal: 'border-teal-200 bg-teal-50 text-teal-700',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  sky: 'border-sky-200 bg-sky-50 text-sky-700',
  violet: 'border-violet-200 bg-violet-50 text-violet-700',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
  slate: 'border-slate-200 bg-slate-50 text-slate-600',
  navy: 'border-slate-700 bg-slate-900 text-slate-100',
} as const;

export type PillTone = keyof typeof PILL_TONES;

export function Pill({
  children,
  tone = 'slate',
  className,
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-5',
        PILL_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function FeatureGrid({
  children,
  cols = 2,
  className,
}: {
  children: ReactNode;
  cols?: 2 | 3;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'my-6 grid gap-3.5',
        cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2',
        className,
      )}
    >
      {children}
    </div>
  );
}

const CARD_TONES = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/10',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  navy: 'bg-slate-900 text-teal-300 ring-slate-900/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/10',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/10',
} as const;

export type CardTone = keyof typeof CARD_TONES;

export function FeatureCard({
  icon: Icon,
  title,
  tone = 'teal',
  children,
  href,
  linkLabel = 'Read more',
}: {
  icon: LucideIcon;
  title: string;
  tone?: CardTone;
  children: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  const body = (
    <>
      <span className={cn('flex size-9 items-center justify-center rounded-lg ring-1', CARD_TONES[tone])}>
        <Icon className="size-[18px]" />
      </span>
      <h3 className="mt-3.5 text-[14.5px] font-semibold tracking-tight text-slate-900">{title}</h3>
      <div className="mt-1.5 text-[13.5px] leading-[1.65] text-slate-600">{children}</div>
      {href ? (
        <span className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-teal-700">
          {linkLabel}
          <ArrowRight className="size-3.5 transition-transform group-hover/link:translate-x-0.5" />
        </span>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group/link block rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,27,45,0.04)] transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md hover:shadow-teal-900/5"
      >
        {body}
      </Link>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,27,45,0.04)]">
      {body}
    </div>
  );
}

export function Panel({
  title,
  children,
  className,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('my-6 overflow-hidden rounded-xl border border-slate-200 bg-white', className)}>
      {title ? (
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </div>
      ) : null}
      <div className="p-4 text-[13.5px] leading-[1.7] text-slate-600 sm:p-5">{children}</div>
    </div>
  );
}

export function Divider() {
  return <hr className="my-10 border-slate-200" />;
}

export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith('http')) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-teal-700 underline decoration-teal-600/30 underline-offset-2 hover:decoration-teal-600"
      >
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      className="font-medium text-teal-700 underline decoration-teal-600/30 underline-offset-2 hover:decoration-teal-600"
    >
      {children}
    </Link>
  );
}

/** A compact doc-reference strip at the bottom of conceptual pages. */
export function ContinueReading({
  links,
}: {
  links: Array<{ href: string; title: string; description: string; icon?: LucideIcon }>;
}) {
  return (
    <div className="my-10 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-500">
        <BookOpen className="size-3.5 text-teal-600" /> Continue reading
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {links.map(({ href, title, description, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-teal-200 hover:shadow-sm"
          >
            {Icon ? (
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
                <Icon className="size-4" />
              </span>
            ) : null}
            <span className="min-w-0">
              <span className="block text-[13.5px] font-semibold text-slate-900 group-hover:text-teal-800">
                {title}
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-relaxed text-slate-500">{description}</span>
            </span>
            <ArrowRight className="ml-auto mt-1 size-4 shrink-0 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-teal-600" />
          </Link>
        ))}
      </div>
    </div>
  );
}
