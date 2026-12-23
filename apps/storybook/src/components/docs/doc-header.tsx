import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { hrefFor, type NavPage } from '@/content/nav';

const GROUP_TONES: Record<string, string> = {
  'Getting Started': 'border-teal-200 bg-teal-50 text-teal-700',
  Architecture: 'border-sky-200 bg-sky-50 text-sky-700',
  Applications: 'border-violet-200 bg-violet-50 text-violet-700',
  'Interaction Flows': 'border-amber-200 bg-amber-50 text-amber-800',
  Reference: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

export function DocHeader({ page }: { page: NavPage }) {
  return (
    <header className="mb-9 border-b border-slate-200 pb-8">
      <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-400">
        <Link href="/docs" className="transition-colors hover:text-teal-700">
          Docs
        </Link>
        <ChevronRight className="size-3.5 text-slate-300" />
        <span>{page.group}</span>
        <ChevronRight className="size-3.5 text-slate-300" />
        <span className="text-slate-500">{page.navTitle}</span>
      </div>
      <div className="mb-3">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] ${
            GROUP_TONES[page.group] ?? 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          {page.group}
        </span>
      </div>
      <h1 className="text-[30px] font-semibold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[37px]">
        {page.title}
      </h1>
      <p className="mt-3.5 max-w-2xl text-[16px] leading-[1.7] text-slate-600 sm:text-[16.5px]">
        {page.description}
      </p>
      {page.slug ? (
        <div className="mt-4 hidden">
          <Link href={hrefFor(page.slug)}>{page.title}</Link>
        </div>
      ) : null}
    </header>
  );
}
