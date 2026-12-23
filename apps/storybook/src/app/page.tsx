import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Building2,
  CalendarClock,
  CheckCircle2,
  Database,
  FileText,
  Landmark,
  LayoutGrid,
  Layers,
  MapPin,
  Monitor,
  Package,
  Palette,
  ReceiptText,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Workflow,
  Zap,
} from 'lucide-react';
import { Brand, BrandMark, GithubIcon } from '@/components/brand';
import { ScreenshotGallery } from '@/components/docs/gallery';
import { ALL_PAGES, NAV_GROUPS, hrefFor } from '@/content/nav';

const SECTION_META: Record<
  string,
  { icon: typeof Rocket; blurb: string; accent: string; iconTone: string }
> = {
  start: {
    icon: Rocket,
    blurb: 'Get the monorepo running, connect Supabase and understand the workspace layout.',
    accent: 'from-teal-500/15 to-transparent',
    iconTone: 'bg-teal-50 text-teal-700 ring-teal-600/10',
  },
  architecture: {
    icon: Layers,
    blurb: 'How clients, shared domain logic, Supabase services and PostgreSQL fit together.',
    accent: 'from-sky-500/15 to-transparent',
    iconTone: 'bg-sky-50 text-sky-700 ring-sky-600/10',
  },
  applications: {
    icon: LayoutGrid,
    blurb: 'Inside the Next.js portal, the Expo app, the shared package and the design system.',
    accent: 'from-violet-500/15 to-transparent',
    iconTone: 'bg-violet-50 text-violet-700 ring-violet-600/10',
  },
  flows: {
    icon: Workflow,
    blurb: 'Step-by-step product journeys from receipt capture to balanced journals and VAT.',
    accent: 'from-amber-500/15 to-transparent',
    iconTone: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  },
  reference: {
    icon: BookOpen,
    blurb: 'Complete screenshot galleries for web and mobile, plus limitations and roadmap.',
    accent: 'from-emerald-500/15 to-transparent',
    iconTone: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  },
};

const HIGHLIGHTS = [
  {
    icon: Building2,
    title: 'Multi-entity, multi-currency',
    body: 'One login across many companies with a distinct role in each. Every query, ledger and report is scoped to the active entity and its base currency.',
  },
  {
    icon: ReceiptText,
    title: 'Receipts to ledger, automatically',
    body: 'Approve a field expense claim and a Postgres trigger posts Dr Expense + Dr Input VAT / Cr Staff Payable in one balanced entry.',
  },
  {
    icon: ShieldCheck,
    title: 'Security enforced in Postgres',
    body: 'Row-Level Security on all ten tables, folder-scoped storage policies and guarded RPCs — mirrored in the UI by a shared RBAC matrix.',
  },
  {
    icon: Landmark,
    title: 'UAE-ready reporting',
    body: 'Trial Balance, Profit & Loss, Balance Sheet and a 5% VAT summary are SQL views over posted journals, always current and exportable.',
  },
];

export default function LandingPage() {
  const totalPages = ALL_PAGES.length;

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden bg-[#0a1c26] text-white">
        <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
        <div
          className="absolute -left-32 top-[-10rem] size-[34rem] rounded-full bg-teal-500/20 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="absolute -right-24 top-[10rem] size-[30rem] rounded-full bg-emerald-500/10 blur-[120px]"
          aria-hidden="true"
        />

        {/* Nav */}
        <header className="relative z-10 mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark size={32} />
            <span className="text-[15px] font-bold tracking-tight text-white">
              Nex<span className="text-teal-300">Ledger</span>
            </span>
            <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-slate-300">
              Docs
            </span>
          </Link>
          <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 sm:flex">
            <Link
              href="/docs"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              Documentation
            </Link>
            <Link
              href="/docs/architecture"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              Architecture
            </Link>
            <Link
              href="/docs/flows/expense-to-ledger"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              Flows
            </Link>
            <Link
              href="/docs/screens/web"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
            >
              Screens
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a
              href="https://github.com/NaveenMathramkott/NexLedger"
              target="_blank"
              rel="noreferrer"
              aria-label="View NexLedger on GitHub"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white sm:px-3"
            >
              <GithubIcon className="size-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
            <Link
              href="/docs/screens/web"
              className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:bg-white/10 md:inline-flex"
            >
              <Monitor className="size-3.5" /> Web screens
            </Link>
            <a
              href="https://nexledgersupa.vercel.app/"
              target="_blank"
              rel="noreferrer"
              aria-label="Open the live NexLedger web app"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-400/30 bg-teal-400/10 px-3 text-[12.5px] font-semibold text-teal-100 transition-colors hover:bg-teal-400/20"
            >
              <span className="hidden sm:inline">Live app</span>
              <span className="sm:hidden">App</span>
              <ArrowUpRight className="size-3.5" />
            </a>
            <Link
              href="/docs/getting-started"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-1.5 text-[12.5px] font-semibold text-slate-950 transition-colors hover:bg-teal-400"
            >
              Quickstart <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </header>

        <div className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-1 text-[11.5px] font-semibold text-teal-200">
                <Sparkles className="size-3.5" />
                Engineering &amp; Product Documentation · v1.0
              </div>
              <h1 className="mt-5 text-[38px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[52px]">
                The ledger, the workflow and the receipts —{' '}
                <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-teal-200 bg-clip-text text-transparent">
                  documented end to end.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-[15.5px] leading-[1.75] text-slate-300 sm:text-[16.5px]">
                NexLedger is a multi-entity, multi-currency ERP and workforce operations platform for UAE project
                businesses. Explore the architecture, Supabase integration, web and Expo apps, product flows and every
                captured screen.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-semibold text-slate-900 shadow-lg shadow-slate-950/30 transition-all hover:-translate-y-0.5 hover:bg-teal-50"
                >
                  Read the documentation <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/docs/screens/web"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[13.5px] font-semibold text-slate-100 transition-colors hover:bg-white/10"
                >
                  <LayoutGrid className="size-4 text-teal-300" /> Browse the screens
                </Link>
              </div>
              <dl className="mt-9 grid max-w-lg grid-cols-3 gap-3">
                {[
                  { value: '2', label: 'client apps', sub: 'Next.js + Expo' },
                  { value: '10', label: 'Postgres tables', sub: 'RLS on all' },
                  { value: '31', label: 'captured screens', sub: '12 web · 19 mobile' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
                    <dt className="num text-[24px] font-semibold leading-none tracking-tight text-teal-300">
                      {stat.value}
                    </dt>
                    <dd className="mt-1.5 text-[12px] font-semibold text-slate-200">{stat.label}</dd>
                    <dd className="text-[10.5px] text-slate-400">{stat.sub}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Hero visual */}
            <div className="relative mx-auto w-full max-w-[540px]">
              <div className="float-slow relative">
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-2xl shadow-slate-950/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/webScreens/dashboardScreen.png"
                    alt="NexLedger web dashboard showing KPI cards, revenue vs expenses chart and approval queue"
                    className="aspect-[2940/1670] w-full object-cover object-top"
                  />
                </div>
                <div className="absolute -bottom-9 -left-4 w-[148px] overflow-hidden rounded-[1.4rem] border-[4px] border-slate-900 bg-slate-900 shadow-2xl shadow-slate-950/60 sm:-left-8 sm:w-[170px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/mobileScreens/homeScreen.png"
                    alt="NexLedger mobile dashboard home screen"
                    className="aspect-[1320/2868] w-full object-cover object-top"
                  />
                </div>
                <div className="absolute -right-2 top-6 hidden rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 shadow-xl backdrop-blur sm:block">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-teal-300">
                    <Zap className="size-3" /> Auto-posted
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-200">Dr Expense 100 · Dr VAT 5</p>
                  <p className="font-mono text-[11px] text-slate-400">Cr Staff Payable 105</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stack strip */}
        <div className="relative z-10 border-t border-white/[0.07]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4 text-[11.5px] font-medium text-slate-400">
            <span className="flex items-center gap-2">
              <Monitor className="size-3.5 text-teal-400" /> Next.js 16 · React 19 · Tailwind v4
            </span>
            <span className="flex items-center gap-2">
              <Smartphone className="size-3.5 text-teal-400" /> Expo SDK 58 · React Navigation 7
            </span>
            <span className="flex items-center gap-2">
              <Database className="size-3.5 text-teal-400" /> Supabase · PostgreSQL · RLS · Realtime
            </span>
            <span className="flex items-center gap-2">
              <Package className="size-3.5 text-teal-400" /> Shared TypeScript domain package
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Highlights */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Why NexLedger</p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-slate-900 sm:text-[34px]">
            One system from field receipt to financial statement.
          </h2>
          <p className="mt-3 text-[15px] leading-[1.75] text-slate-600">
            Project businesses lose hours reconciling spreadsheets, chat approvals and paper receipts. NexLedger closes
            that loop with real double-entry accounting, role-based access and live reporting across web and mobile.
          </p>
        </div>

        <div className="mt-9 grid gap-4 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,27,45,0.04)] transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md hover:shadow-teal-900/5"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
                <item.icon className="size-[18px]" />
              </span>
              <h3 className="mt-4 text-[16px] font-semibold tracking-tight text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.7] text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------- Docs sections */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Documentation</p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-slate-900 sm:text-[34px]">
                {totalPages} pages across five sections.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-slate-600">
                Structured like a product handbook: start with setup, go deep on architecture and database internals,
                follow the interaction flows, then browse every screen.
              </p>
            </div>
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
            >
              Open introduction <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {NAV_GROUPS.map((group) => {
              const meta = SECTION_META[group.id] ?? SECTION_META.start;
              const first = group.pages[0];
              return (
                <div
                  key={group.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,27,45,0.04)] transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md hover:shadow-teal-900/5"
                >
                  <div
                    className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${meta.accent}`}
                    aria-hidden="true"
                  />
                  <div className="relative flex items-center gap-3">
                    <span className={`flex size-10 items-center justify-center rounded-xl ring-1 ${meta.iconTone}`}>
                      <meta.icon className="size-[18px]" />
                    </span>
                    <div>
                      <h3 className="text-[15.5px] font-semibold tracking-tight text-slate-900">{group.title}</h3>
                      <p className="text-[11.5px] font-medium text-slate-400">{group.pages.length} pages</p>
                    </div>
                  </div>
                  <p className="relative mt-3 text-[13px] leading-[1.65] text-slate-600">{meta.blurb}</p>
                  <ul className="relative mt-4 flex-1 space-y-1">
                    {group.pages.map((page) => (
                      <li key={page.slug || 'introduction'}>
                        <Link
                          href={hrefFor(page.slug)}
                          className="-mx-2 flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-slate-600 transition-colors hover:bg-teal-50/70 hover:text-teal-800"
                        >
                          {page.navTitle}
                          <ArrowUpRight className="size-3.5 shrink-0 text-slate-300" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={hrefFor(first.slug)}
                    className="relative mt-4 inline-flex items-center gap-1.5 border-t border-slate-100 pt-3.5 text-[12.5px] font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Start with {first.navTitle} <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              );
            })}

            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0a1c26] p-5 text-white shadow-lg shadow-slate-950/20">
              <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/20 bg-teal-400/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-teal-200">
                  <FileText className="size-3" /> Reference
                </span>
                <h3 className="mt-3 text-[19px] font-semibold leading-tight tracking-tight">
                  See the product, not just the code.
                </h3>
                <p className="mt-2 text-[13px] leading-[1.65] text-slate-300">
                  Thirty-one full-resolution screenshots of the web portal and Expo app, grouped by feature with
                  captions and keyboard-friendly lightboxes.
                </p>
              </div>
              <div className="relative mt-5 grid gap-2">
                <Link
                  href="/docs/screens/web"
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-100 transition-colors hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Monitor className="size-4 text-teal-300" /> Web screens · 12
                  </span>
                  <ArrowRight className="size-3.5 text-slate-400" />
                </Link>
                <Link
                  href="/docs/screens/mobile"
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-100 transition-colors hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Smartphone className="size-4 text-teal-300" /> Mobile screens · 19
                  </span>
                  <ArrowRight className="size-3.5 text-slate-400" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Showcase */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Product tour</p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-slate-900 sm:text-[34px]">
              Designed as one product across desk and field.
            </h2>
            <p className="mt-3 text-[15px] leading-[1.75] text-slate-600">
              Teal primary actions, navy hero surfaces and a calm slate canvas carry through both apps. Click any
              image to open the lightbox.
            </p>
          </div>
        </div>

        <ScreenshotGallery
          items={[
            {
              src: '/assets/webScreens/approvalScreen.png',
              alt: 'NexLedger web approval command center',
              title: 'Approval Command Center',
              caption: 'Receipt preview, live journal preview and approve / reject / mark-paid actions.',
            },
            {
              src: '/assets/webScreens/financialReportScreen.png',
              alt: 'NexLedger web financial reports',
              title: 'Financial Reports',
              caption: 'Trial Balance, P&L, Balance Sheet and a 5% VAT summary with CSV exports.',
            },
          ]}
        />
        <ScreenshotGallery
          variant="mobile"
          items={[
            {
              src: '/assets/mobileScreens/newExpenseClaimScreen.png',
              alt: 'NexLedger mobile new expense claim form',
              title: 'Capture a claim',
              caption: 'Receipt camera, VAT and FX in one form.',
            },
            {
              src: '/assets/mobileScreens/workforceAndShiftScreen.png',
              alt: 'NexLedger mobile workforce and shifts list',
              title: 'GPS shifts',
              caption: 'Clock in and out with captured coordinates.',
            },
            {
              src: '/assets/mobileScreens/generalLedgerScreen.png',
              alt: 'NexLedger mobile general ledger',
              title: 'Ledger on the go',
              caption: 'Posted journals with expandable lines.',
            },
            {
              src: '/assets/mobileScreens/financialReportScreen.png',
              alt: 'NexLedger mobile financial reports',
              title: 'Reports anywhere',
              caption: 'Trial Balance, P&L, Balance Sheet and VAT.',
            },
          ]}
        />
      </section>

      {/* ------------------------------------------------------------ Flow teaser */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Signature flow</p>
              <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-slate-900 sm:text-[34px]">
                From a photo of a receipt to a balanced journal.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.75] text-slate-600">
                A field worker submits a claim on mobile with a receipt photo. A manager approves it from the web
                portal or their phone. Postgres posts the double-entry journal atomically — and Trial Balance, P&amp;L
                and the VAT summary update immediately.
              </p>
              <ul className="mt-5 space-y-2.5">
                {[
                  'Private receipts bucket with folder-scoped storage policies',
                  'Approval triggers Dr Expense + Dr Input VAT / Cr Staff Payable',
                  'Realtime invalidates both clients within moments',
                  'Audit trail snapshots every claim and journal change',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-slate-600">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-600" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/docs/flows/expense-to-ledger"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-teal-800"
              >
                Follow the flow <ArrowRight className="size-4" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Claim lifecycle</p>
              <ol className="mt-4 space-y-3">
                {[
                  { step: '01', title: 'Submit', detail: 'Staff upload a receipt and claim details on mobile.', icon: ReceiptText, tone: 'bg-teal-50 text-teal-700' },
                  { step: '02', title: 'Review', detail: 'Manager previews the receipt and the exact journal to be posted.', icon: FileText, tone: 'bg-sky-50 text-sky-700' },
                  { step: '03', title: 'Approve', detail: 'BEFORE UPDATE trigger posts the balanced entry automatically.', icon: Zap, tone: 'bg-amber-50 text-amber-700' },
                  { step: '04', title: 'Report', detail: 'Trial Balance, P&L and VAT summary recalculate from posted lines.', icon: CalendarClock, tone: 'bg-emerald-50 text-emerald-700' },
                  { step: '05', title: 'Pay', detail: 'Finance marks the claim paid once the staff member is reimbursed.', icon: Landmark, tone: 'bg-violet-50 text-violet-700' },
                ].map((item) => (
                  <li key={item.step} className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5">
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}>
                      <item.icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-baseline gap-2">
                        <span className="font-mono text-[10.5px] font-bold text-slate-400">{item.step}</span>
                        <span className="text-[13.5px] font-semibold text-slate-900">{item.title}</span>
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-900 to-[#0a1c26] px-6 py-10 text-white sm:px-10 sm:py-12">
          <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
          <div
            className="absolute -right-16 -top-20 size-72 rounded-full bg-teal-400/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-teal-100">
                <Rocket className="size-3" /> Ready to run it
              </p>
              <h2 className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.025em] sm:text-[32px]">
                Stand the stack up locally in minutes.
              </h2>
              <p className="mt-2.5 text-[14px] leading-[1.7] text-teal-50/80">
                Apply five SQL migrations, add one env file per app and sign in with a seeded account. No browser mock
                backend, no local dummy data layer — everything comes from Supabase.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href="/docs/getting-started"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-semibold text-teal-900 shadow-lg shadow-teal-950/20 transition-all hover:-translate-y-0.5 hover:bg-teal-50"
              >
                Quickstart guide <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/docs/architecture"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-white/15"
              >
                System architecture
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col justify-between gap-8 md:flex-row">
            <div className="max-w-sm">
              <Brand href="/" subtitle="Docs" />
              <p className="mt-3 text-[12.5px] leading-relaxed text-slate-500">
                Documentation for NexLedger — a multi-entity, multi-currency ERP and workforce operations platform
                built with Next.js, Expo, Supabase and PostgreSQL.
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {['Next.js 16', 'React 19', 'Expo SDK 58', 'Supabase', 'PostgreSQL', 'Tailwind v4'].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-8 sm:grid-cols-3 md:max-w-xl">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Getting Started</p>
                <ul className="mt-3 space-y-2 text-[12.5px]">
                  {NAV_GROUPS[0].pages.map((p) => (
                    <li key={p.slug || 'introduction'}>
                      <Link href={hrefFor(p.slug)} className="text-slate-600 transition-colors hover:text-teal-700">
                        {p.navTitle}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Architecture</p>
                <ul className="mt-3 space-y-2 text-[12.5px]">
                  {NAV_GROUPS[1].pages.map((p) => (
                    <li key={p.slug}>
                      <Link href={hrefFor(p.slug)} className="text-slate-600 transition-colors hover:text-teal-700">
                        {p.navTitle}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Applications</p>
                <ul className="mt-3 space-y-2 text-[12.5px]">
                  {NAV_GROUPS[2].pages.map((p) => (
                    <li key={p.slug}>
                      <Link href={hrefFor(p.slug)} className="text-slate-600 transition-colors hover:text-teal-700">
                        {p.navTitle}
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400">Flows</p>
                <ul className="mt-3 space-y-2 text-[12.5px]">
                  {NAV_GROUPS[3].pages.map((p) => (
                    <li key={p.slug}>
                      <Link href={hrefFor(p.slug)} className="text-slate-600 transition-colors hover:text-teal-700">
                        {p.navTitle}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-9 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-5 text-[11.5px] text-slate-400 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} NexLedger. Documentation site for internal &amp; engineering reference.</span>
            <span className="flex items-center gap-4">
              <Link href="/docs/screens/web" className="transition-colors hover:text-teal-700">
                Web screens
              </Link>
              <Link href="/docs/screens/mobile" className="transition-colors hover:text-teal-700">
                Mobile screens
              </Link>
              <Link href="/docs/roadmap" className="transition-colors hover:text-teal-700">
                Roadmap
              </Link>
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <a
                  href="https://github.com/NaveenMathramkott/NexLedger"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-teal-700"
                >
                  <GithubIcon className="size-3.5" /> GitHub
                </a>
              </span>
              <a
                href="https://naveenmathramkott.vercel.app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 transition-colors hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
              >
                Portfolio <ArrowUpRight className="size-3" />
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
