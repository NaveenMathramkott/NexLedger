import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { BrandMark } from '@/components/brand';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a1c26] px-5 text-center text-white">
      <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
      <div className="relative max-w-md">
        <BrandMark size={44} rounded="rounded-xl" className="mx-auto" />
        <p className="mt-6 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300">404 · Page not found</p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-tight sm:text-[34px]">This page is not in the ledger.</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate-400">
          The documentation page you are looking for doesn&apos;t exist or has moved. Head back to the introduction or
          jump into the quickstart.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/docs"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2.5 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-teal-400"
          >
            <ArrowLeft className="size-3.5" /> Introduction
          </Link>
          <Link
            href="/docs/getting-started"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-[13px] font-semibold text-slate-200 transition-colors hover:bg-white/10"
          >
            <Compass className="size-3.5" /> Quickstart
          </Link>
        </div>
      </div>
    </div>
  );
}
