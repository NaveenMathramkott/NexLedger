'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  LayoutGrid,
  Menu,
  Monitor,
  Rocket,
  Search,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Brand, GithubIcon } from '@/components/brand';
import {
  ALL_PAGES,
  NAV_GROUPS,
  hrefFor,
  normalizePathname,
  type NavGroup,
  type NavPage,
} from '@/content/nav';
import { cn } from '@/lib/utils';

const GROUP_ICONS: Record<string, LucideIcon> = {
  rocket: Rocket,
  boxes: Boxes,
  layout: LayoutGrid,
  workflow: Workflow,
  book: BookOpen,
};

interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}

function SidebarNav({
  groups,
  activeSlug,
  onNavigate,
}: {
  groups: NavGroup[];
  activeSlug: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Documentation" className="space-y-6">
      {groups.map((group) => {
        const Icon = GROUP_ICONS[group.icon] ?? BookOpen;
        return (
          <div key={group.id}>
            <div className="mb-1.5 flex items-center gap-2 px-2.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">
              <Icon className="size-3.5 text-teal-600/80" />
              {group.title}
            </div>
            <ul className="space-y-0.5">
              {group.pages.map((page) => {
                const active = activeSlug === page.slug;
                return (
                  <li key={page.slug || 'introduction'}>
                    <Link
                      href={hrefFor(page.slug)}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center rounded-lg py-1.5 pl-3 pr-2.5 text-[13px] leading-snug transition-colors',
                        active
                          ? 'bg-teal-50 font-semibold text-teal-800 ring-1 ring-inset ring-teal-600/10'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-full bg-teal-600 transition-opacity',
                          active ? 'opacity-100' : 'opacity-0',
                        )}
                        aria-hidden="true"
                      />
                      {page.navTitle}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function matchesQuery(page: NavPage, query: string): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [page.title, page.navTitle, page.description, page.group, ...page.keywords]
    .join(' ')
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

export function DocsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeSlug = normalizePathname(pathname);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeResult, setActiveResult] = useState(0);
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeHeading, setActiveHeading] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => ALL_PAGES.filter((page) => matchesQuery(page, query)), [query]);

  const currentIndex = useMemo(() => ALL_PAGES.findIndex((p) => p.slug === activeSlug), [activeSlug]);
  const previous = currentIndex > 0 ? ALL_PAGES[currentIndex - 1] : undefined;
  const next = currentIndex >= 0 && currentIndex < ALL_PAGES.length - 1 ? ALL_PAGES[currentIndex + 1] : undefined;

  /* Close mobile nav on route change */
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  /* Global search shortcut */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* Focus search input when opened */
  useEffect(() => {
    if (!searchOpen) return;
    setQuery('');
    setActiveResult(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [searchOpen]);

  /* Lock body scroll for overlays */
  useEffect(() => {
    if (!mobileOpen && !searchOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen, searchOpen]);

  /* Collect headings for "On this page" after navigation paints */
  useEffect(() => {
    let cancelled = false;
    const collect = () => {
      if (cancelled) return;
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>('[data-doc-content] h2[id], [data-doc-content] h3[id]'),
      );
      const found: Heading[] = nodes
        .map((node) => ({
          id: node.id,
          text: (node.textContent ?? '').replace(/#\s*$/, '').trim(),
          level: node.tagName === 'H2' ? (2 as const) : (3 as const),
        }))
        .filter((heading) => heading.id && heading.text);
      setHeadings(found);
      setActiveHeading(found[0]?.id ?? '');
    };
    const timer = window.setTimeout(collect, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname]);

  /* Scroll spy */
  useEffect(() => {
    if (headings.length === 0) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const offset = 130;
      let current = headings[0]?.id ?? '';
      for (const heading of headings) {
        const el = document.getElementById(heading.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offset) current = heading.id;
        else break;
      }
      setActiveHeading((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [headings]);

  const go = (page: NavPage) => {
    setSearchOpen(false);
    router.push(hrefFor(page.slug));
  };

  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setSearchOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveResult((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveResult((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const page = results[activeResult];
      if (page) go(page);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Top bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1480px] items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="-ml-1 inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          >
            <Menu className="size-[18px]" />
          </button>

          <Brand href="/" subtitle="Docs" />

          <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
            <Link
              href="/docs"
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                pathname.startsWith('/docs') ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900',
              )}
            >
              Documentation
            </Link>
            <Link
              href="/docs/architecture"
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                pathname.startsWith('/docs/architecture') ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-900',
              )}
            >
              Architecture
            </Link>
            <Link
              href="/docs/screens/web"
              className={cn(
                'rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                pathname.startsWith('/docs/screens') ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-900',
              )}
            >
              Screens
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[12.5px] text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-700 sm:w-56 sm:justify-between"
              aria-label="Search documentation"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="size-3.5 text-slate-400 group-hover:text-teal-600" />
                <span className="hidden sm:inline">Search docs…</span>
              </span>
              <kbd className="hidden items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400 sm:inline-flex">
                ⌘K
              </kbd>
            </button>
            <a
              href="https://github.com/NaveenMathramkott/NexLedger"
              target="_blank"
              rel="noreferrer"
              aria-label="View NexLedger on GitHub"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[12.5px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <GithubIcon className="size-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
            <a
              href="https://nexledgersupa.vercel.app/"
              target="_blank"
              rel="noreferrer"
              aria-label="Open the live NexLedger web app"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-[12.5px] font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-100"
            >
              <span className="hidden sm:inline">Live app</span>
              <span className="sm:hidden">App</span>
              <ArrowUpRight className="size-3.5" />
            </a>
            <Link
              href="/docs/getting-started"
              className="hidden h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-teal-800 md:inline-flex"
            >
              Quickstart
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1480px]">
        {/* Desktop sidebar */}
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-[268px] shrink-0 overflow-y-auto border-r border-slate-200/70 px-4 py-7 lg:block">
          <SidebarNav groups={NAV_GROUPS} activeSlug={activeSlug} />
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
              <Monitor className="size-3.5 text-teal-600" /> Full reference
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500">
              Browse every screen in the{' '}
              <Link href="/docs/screens/web" className="font-semibold text-teal-700 hover:underline">
                web
              </Link>{' '}
              and{' '}
              <Link href="/docs/screens/mobile" className="font-semibold text-teal-700 hover:underline">
                mobile
              </Link>{' '}
              galleries.
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1">
          <main className="min-w-0 flex-1 px-5 py-9 sm:px-8 lg:px-12 lg:py-11">
            <div className="mx-auto max-w-3xl">
              <article data-doc-content>{children}</article>

              {previous || next ? (
                <nav aria-label="Pagination" className="mt-14 grid gap-3 border-t border-slate-200 pt-7 sm:grid-cols-2">
                  {previous ? (
                    <Link
                      href={hrefFor(previous.slug)}
                      className="group rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-teal-200 hover:shadow-sm"
                    >
                      <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-400">
                        <ChevronLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                        Previous
                      </span>
                      <span className="mt-1 block text-[13.5px] font-semibold text-slate-800 group-hover:text-teal-800">
                        {previous.title}
                      </span>
                    </Link>
                  ) : (
                    <span className="hidden sm:block" />
                  )}
                  {next ? (
                    <Link
                      href={hrefFor(next.slug)}
                      className="group rounded-xl border border-slate-200 bg-white p-3.5 text-right transition-all hover:border-teal-200 hover:shadow-sm"
                    >
                      <span className="flex items-center justify-end gap-1 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-400">
                        Next
                        <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                      <span className="mt-1 block text-[13.5px] font-semibold text-slate-800 group-hover:text-teal-800">
                        {next.title}
                      </span>
                    </Link>
                  ) : null}
                </nav>
              ) : null}

              <footer className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-5 text-[11.5px] text-slate-400 sm:flex-row sm:items-center">
                <span>NexLedger Documentation · Multi-Entity Finance &amp; Workforce ERP</span>
                <span className="flex items-center gap-4">
                  <Link href="/" className="transition-colors hover:text-teal-700">
                    Back to overview
                  </Link>
                  <a
                    href="https://naveenmathramkott.vercel.app"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-500 transition-colors hover:text-teal-700"
                  >
                    Portfolio <ArrowUpRight className="size-3" />
                  </a>
                </span>
              </footer>
            </div>
          </main>

          {/* On this page */}
          {headings.length >= 2 ? (
            <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-[232px] shrink-0 overflow-y-auto px-4 py-11 xl:block">
              <p className="mb-2.5 text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">
                On this page
              </p>
              <ul className="space-y-0.5 border-l border-slate-200">
                {headings.map((heading) => {
                  const active = activeHeading === heading.id;
                  return (
                    <li key={heading.id}>
                      <a
                        href={`#${heading.id}`}
                        className={cn(
                          '-ml-px block border-l-2 py-1 pr-1 text-[12.5px] leading-snug transition-colors',
                          heading.level === 2 ? 'pl-3' : 'pl-6',
                          active
                            ? 'border-teal-600 font-semibold text-teal-800'
                            : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
                        )}
                      >
                        {heading.text}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </aside>
          ) : null}
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-950/45 backdrop-blur-sm animate-fade-in"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Documentation navigation"
            className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] animate-drawer-in flex-col border-r border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <Brand href="/" subtitle="Docs" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-6">
              <SidebarNav groups={NAV_GROUPS} activeSlug={activeSlug} onNavigate={() => setMobileOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}

      {/* Search dialog */}
      {searchOpen ? (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/40 px-4 pt-[11vh] backdrop-blur-sm animate-fade-in"
          onClick={() => setSearchOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search documentation"
            className="w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4">
              <Search className="size-4 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveResult(0);
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search the documentation…"
                aria-label="Search documentation"
                className="h-12 w-full bg-transparent text-[14px] text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500 hover:bg-slate-100"
              >
                esc
              </button>
            </div>

            <div className="max-h-[56vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[13.5px] font-semibold text-slate-700">No pages found</p>
                  <p className="mt-1 text-[12px] text-slate-400">
                    Try a broader term like “security”, “reports” or “claims”.
                  </p>
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {results.map((page, i) => {
                    const active = i === activeResult;
                    return (
                      <li key={page.slug || 'introduction'}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveResult(i)}
                          onClick={() => go(page)}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                            active ? 'bg-teal-50' : 'hover:bg-slate-50',
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13.5px] font-semibold text-slate-900">
                                {page.title}
                              </span>
                              <span className="shrink-0 rounded-full border border-slate-200 bg-white px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                                {page.group}
                              </span>
                            </span>
                            <span className="mt-0.5 line-clamp-1 block text-[11.5px] text-slate-500">
                              {page.description}
                            </span>
                          </span>
                          {active ? (
                            <CornerDownLeft className="size-3.5 shrink-0 text-teal-600" />
                          ) : (
                            <ArrowRight className="size-3.5 shrink-0 text-slate-300" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400">
              <span className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 py-px font-mono text-[10px]">↑</kbd>
                  <kbd className="rounded border border-slate-200 bg-white px-1 py-px font-mono text-[10px]">↓</kbd>
                  navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-slate-200 bg-white px-1 py-px font-mono text-[10px]">↵</kbd>
                  open
                </span>
              </span>
              <span className="hidden sm:inline">{results.length} pages</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
