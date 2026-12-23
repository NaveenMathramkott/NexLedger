'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GalleryItem {
  src: string;
  alt: string;
  title?: string;
  caption?: string;
  badge?: string;
}

export function ScreenshotGallery({
  items,
  variant = 'web',
  className,
}: {
  items: GalleryItem[];
  variant?: 'web' | 'mobile' | 'plain';
  className?: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) => {
      setOpenIndex((current) => {
        if (current === null) return current;
        return (current + delta + items.length) % items.length;
      });
    },
    [items.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [openIndex, close, step]);

  const open = openIndex !== null ? items[openIndex] : null;

  return (
    <>
      <div
        className={cn(
          'my-7 grid gap-x-4 gap-y-5',
          variant === 'mobile'
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            : variant === 'web'
              ? 'sm:grid-cols-2'
              : 'sm:grid-cols-2 lg:grid-cols-3',
          className,
        )}
      >
        {items.map((item, i) => (
          <figure key={item.src + i} className="group min-w-0">
            <button
              type="button"
              onClick={() => setOpenIndex(i)}
              className={cn(
                'relative block w-full cursor-zoom-in overflow-hidden bg-slate-100 text-left focus-visible:outline-none',
                variant === 'mobile'
                  ? 'aspect-[1320/2868] rounded-[1.45rem] border-[5px] border-slate-900 shadow-[0_14px_30px_-14px_rgba(10,28,38,0.45)] ring-1 ring-slate-900/10 transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-[0_20px_38px_-16px_rgba(10,28,38,0.5)]'
                  : 'aspect-[2940/1670] rounded-xl border border-slate-200 shadow-[0_2px_10px_rgba(15,27,45,0.06)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-teal-200 group-hover:shadow-[0_12px_28px_-14px_rgba(15,118,110,0.35)]',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.src}
                alt={item.alt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
              <span className="pointer-events-none absolute inset-0 flex items-end justify-end bg-gradient-to-t from-slate-950/45 via-transparent to-transparent p-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="flex size-7 items-center justify-center rounded-lg bg-white/95 text-slate-700 shadow-sm">
                  <Maximize2 className="size-3.5" />
                </span>
              </span>
              {item.badge ? (
                <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white backdrop-blur-sm">
                  {item.badge}
                </span>
              ) : null}
            </button>
            {item.title || item.caption ? (
              <figcaption className={cn('mt-2.5 px-0.5', variant === 'mobile' && 'text-center')}>
                {item.title ? (
                  <span className="block text-[13px] font-semibold tracking-tight text-slate-800">
                    {item.title}
                  </span>
                ) : null}
                {item.caption ? (
                  <span className="mt-0.5 block text-[12px] leading-[1.55] text-slate-500">
                    {item.caption}
                  </span>
                ) : null}
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open.alt}
          className="fixed inset-0 z-[100] flex animate-fade-in flex-col bg-slate-950/92 backdrop-blur-sm"
          onClick={close}
        >
          <div
            className="flex items-center gap-3 px-4 py-3 text-slate-200 sm:px-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold text-white">{open.title ?? open.alt}</p>
              <p className="text-[11px] text-slate-400">
                {openIndex! + 1} / {items.length}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close image viewer"
              className="ml-auto inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="size-4.5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-16">
            {items.length > 1 ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(-1);
                }}
                aria-label="Previous image"
                className="absolute left-2 z-10 inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-slate-900/70 text-white transition-colors hover:bg-slate-800 sm:left-4"
              >
                <ChevronLeft className="size-5" />
              </button>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={open.src}
              src={open.src}
              alt={open.alt}
              className={cn(
                'max-h-full max-w-full animate-scale-in rounded-xl object-contain shadow-2xl ring-1 ring-white/10',
                variant === 'mobile' ? 'max-h-[78vh]' : 'max-h-[76vh]',
              )}
              onClick={(event) => event.stopPropagation()}
            />
            {items.length > 1 ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  step(1);
                }}
                aria-label="Next image"
                className="absolute right-2 z-10 inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-slate-900/70 text-white transition-colors hover:bg-slate-800 sm:right-4"
              >
                <ChevronRight className="size-5" />
              </button>
            ) : null}
          </div>

          {open.caption ? (
            <div
              className="mx-auto max-w-2xl px-5 pb-5 text-center text-[12.5px] leading-relaxed text-slate-300"
              onClick={(event) => event.stopPropagation()}
            >
              {open.caption}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
