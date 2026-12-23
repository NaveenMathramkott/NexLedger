import {
  ArrowRight,
  BookOpen,
  Boxes,
  Building2,
  CalendarClock,
  Database,
  FileText,
  KeyRound,
  Landmark,
  Layers,
  LineChart,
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
import { CodeBlock } from '@/components/docs/code-block';
import { ScreenshotGallery } from '@/components/docs/gallery';
import {
  Callout,
  ContinueReading,
  FeatureCard,
  FeatureGrid,
  H2,
  H3,
  InlineLink,
  Lead,
  List,
  P,
  Pill,
  Steps,
  Step,
  Table,
} from '@/components/docs/prose';

/* ============================== Introduction ============================== */

export function IntroductionPage() {
  const stats = [
    { value: '2', label: 'client apps', sub: 'Next.js web + Expo mobile' },
    { value: '1', label: 'shared domain package', sub: 'types, RBAC, zod, accounting' },
    { value: '10', label: 'PostgreSQL tables', sub: 'multi-tenant + audit' },
    { value: '4', label: 'reporting views', sub: 'TB · P&L · VAT · Balance Sheet' },
    { value: '4', label: 'entity roles', sub: 'owner → field staff' },
    { value: '31', label: 'captured screens', sub: '12 web + 19 mobile' },
  ];

  return (
    <>
      <Lead>
        NexLedger is a multi-entity, multi-currency <strong className="font-semibold text-slate-800">ERP and workforce
        operations platform</strong> for UAE project businesses. Field teams capture receipts, GPS shift attendance
        and sales on mobile; managers and finance teams approve, post and report from the web portal or their phone —
        all against one Supabase/PostgreSQL backend with enforced double-entry accounting.
      </Lead>

      <H2 id="why-nexledger">Why NexLedger</H2>
      <P>
        Project-driven businesses lose hours every week reconciling spreadsheets, chat approvals and paper receipts.
        NexLedger closes that loop in a single system: an approved expense claim becomes a balanced journal entry
        automatically, and every financial report recalculates from the same ledger immediately.
      </P>

      <FeatureGrid>
        <FeatureCard icon={Building2} title="Multi-entity by design" href="/docs/database">
          One login can belong to many companies with a different role in each. Switch entities from the top bar; the
          entire workspace — chart of accounts, ledger, projects, team and reports — is scoped to the active entity.
        </FeatureCard>
        <FeatureCard icon={ReceiptText} title="Receipts to ledger, automated" href="/docs/flows/expense-to-ledger">
          Submit a claim with a receipt photo on mobile. Approving it triggers a Postgres function that posts Dr
          Expense + Dr Input VAT / Cr Staff Reimbursements Payable in one transaction.
        </FeatureCard>
        <FeatureCard icon={ShieldCheck} title="Security in the database" href="/docs/security">
          Row-Level Security on every table and private storage policies mean access rules hold even if a client is
          compromised. The UI mirrors the same RBAC matrix for a clean, permission-aware experience.
        </FeatureCard>
        <FeatureCard icon={LineChart} title="Live UAE-ready reports" href="/docs/accounting-engine">
          Trial Balance, Profit &amp; Loss, Balance Sheet and a 5% VAT summary are SQL views over posted journals, so
          they are always current and exportable as CSV.
        </FeatureCard>
        <FeatureCard icon={CalendarClock} title="Workforce &amp; GPS shifts" href="/docs/flows/workforce">
          Schedule staff on campaign projects, let them clock in and out with GPS coordinates, capture reported sales
          and field notes, and review coverage from the web or mobile app.
        </FeatureCard>
        <FeatureCard icon={Monitor} title="Web + mobile parity" href="/docs/design-system">
          Both apps share the same teal-and-navy visual language, domain types, form schemas and accounting math, so
          moving between desk and field feels like one product.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="platform-map">One platform, four building blocks</H2>
      <P>
        NexLedger is an npm-workspaces monorepo. Two thin clients sit on top of a shared TypeScript domain package and
        a single Supabase backend (Auth, PostgREST, RPCs, Storage, Realtime and PostgreSQL).
      </P>

      <FeatureGrid cols={3}>
        <FeatureCard icon={Monitor} title="Web portal" tone="teal" href="/docs/web-app" linkLabel="Web app guide">
          Next.js 16 App Router + React 19 + Tailwind CSS v4. The complete management experience for owners, finance
          admins and project managers.
        </FeatureCard>
        <FeatureCard icon={Smartphone} title="Mobile app" tone="emerald" href="/docs/mobile-app" linkLabel="Mobile guide">
          Expo SDK 58 / React Native with React Navigation. Capture receipts, approve on the go and clock shifts with
          GPS verification.
        </FeatureCard>
        <FeatureCard icon={Database} title="Supabase backend" tone="amber" href="/docs/supabase" linkLabel="Integration">
          PostgreSQL with RLS, three PL/pgSQL functions, triggers, reporting views, a private receipts bucket and
          realtime invalidation.
        </FeatureCard>
      </FeatureGrid>

      <Callout type="tip" title="How to read this documentation">
        <p>
          Start with the <InlineLink href="/docs/getting-started">Quickstart</InlineLink> to run the stack, then read{' '}
          <InlineLink href="/docs/architecture">System Architecture</InlineLink> and{' '}
          <InlineLink href="/docs/supabase">Supabase Integration</InlineLink>. Each application and flow page pairs
          diagrams with real screenshots — click any image to open the full-size viewer.
        </p>
      </Callout>

      <H2 id="experience">The product experience</H2>
      <P>
        A role-aware dashboard anchors both apps. Managers see revenue, profit, cash, VAT position and pending
        approvals; field staff get a personal workspace with their next shift, GPS clock-in, claims and quick claim
        submission.
      </P>

      <ScreenshotGallery
        className="sm:grid-cols-1"
        items={[
          {
            src: '/assets/webScreens/dashboardScreen.png',
            alt: 'NexLedger web dashboard with KPI cards, revenue vs expense chart, approval queue and recent journals',
            title: 'Web dashboard — manager / finance view',
            caption:
              'KPI cards, revenue vs expenses chart, approval queue and recent journals, all driven by React Query hooks over Supabase.',
          },
        ]}
      />

      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/homeScreen.png',
            alt: 'NexLedger mobile dashboard home screen',
            title: 'Mobile dashboard',
            caption: 'Role-aware KPIs and quick actions on the Expo app.',
          },
          {
            src: '/assets/mobileScreens/homeScreenTwo.png',
            alt: 'NexLedger mobile dashboard secondary home state with shift and claim cards',
            title: 'Shift &amp; claims focus',
            caption: 'Field-staff workspace shows next shift, clock-in and claim status.',
          },
          {
            src: '/assets/mobileScreens/approvalScreen.png',
            alt: 'NexLedger mobile approvals screen',
            title: 'Approvals inbox',
            caption: 'Review pending claims with approve, reject and mark-paid actions.',
          },
          {
            src: '/assets/mobileScreens/financialReportScreen.png',
            alt: 'NexLedger mobile financial reports screen',
            title: 'Reports on the go',
            caption: 'Trial Balance, P&L, Balance Sheet and VAT summary.',
          },
        ]}
      />

      <H2 id="at-a-glance">Platform at a glance</H2>
      <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="num text-[26px] font-semibold leading-none tracking-tight text-teal-700">{stat.value}</p>
            <p className="mt-1.5 text-[12.5px] font-semibold text-slate-800">{stat.label}</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500">{stat.sub}</p>
          </div>
        ))}
      </div>

      <H2 id="documentation-map">Documentation map</H2>
      <Table
        minWidthClass="min-w-[600px]"
        columns={['Section', 'What you will find', 'Start here']}
        rows={[
          [
            <span key="s" className="inline-flex items-center gap-1.5"><Rocket className="size-3.5 text-teal-600" /> Getting Started</span>,
            'Setup, Supabase migrations, demo accounts, scripts and the monorepo layout.',
            <InlineLink key="l1" href="/docs/getting-started">Quickstart</InlineLink>,
          ],
          [
            <span key="s" className="inline-flex items-center gap-1.5"><Layers className="size-3.5 text-sky-600" /> Architecture</span>,
            'System diagram, integration layer, schema, RLS/RBAC, RPCs and the accounting engine.',
            <InlineLink key="l2" href="/docs/architecture">System overview</InlineLink>,
          ],
          [
            <span key="s" className="inline-flex items-center gap-1.5"><Boxes className="size-3.5 text-violet-600" /> Applications</span>,
            'Route maps, data layers, device capabilities, shared package modules and the design system.',
            <InlineLink key="l3" href="/docs/web-app">Web app</InlineLink>,
          ],
          [
            <span key="s" className="inline-flex items-center gap-1.5"><Workflow className="size-3.5 text-amber-600" /> Interaction Flows</span>,
            'Step-by-step product journeys with screenshots, state machines and journal examples.',
            <InlineLink key="l4" href="/docs/flows/expense-to-ledger">Expense to ledger</InlineLink>,
          ],
          [
            <span key="s" className="inline-flex items-center gap-1.5"><BookOpen className="size-3.5 text-emerald-600" /> Reference</span>,
            'All web and mobile screens in one interactive gallery, plus limitations and roadmap.',
            <InlineLink key="l5" href="/docs/screens/web">Web screens</InlineLink>,
          ],
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/getting-started', title: 'Quickstart', description: 'Run web, mobile and Supabase locally in minutes.', icon: Rocket },
          { href: '/docs/architecture', title: 'System Architecture', description: 'Follow a request from tap to PostgreSQL and back.', icon: Layers },
          { href: '/docs/design-system', title: 'Design System', description: 'Palette, tokens, components and interaction patterns.', icon: Palette },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'The signature workflow end to end.', icon: ReceiptText },
        ]}
      />
    </>
  );
}

/* ================================ Quickstart =============================== */

export function QuickstartPage() {
  return (
    <>
      <Lead>
        NexLedger is <strong className="font-semibold text-slate-800">Supabase-only</strong> — there is no browser demo
        backend and no local dummy data layer. Auth, rows, reports, receipts and realtime events all come from your
        Supabase project. This guide takes you from a fresh clone to a working web portal and mobile app.
      </Lead>

      <H2 id="prerequisites">Prerequisites</H2>
      <List
        items={[
          <>
            <strong className="font-semibold text-slate-800">Node.js 20+</strong> and npm (the monorepo uses npm
            workspaces).
          </>,
          <>
            A <strong className="font-semibold text-slate-800">Supabase project</strong> — either hosted in the
            dashboard or a local stack via the Supabase CLI and Docker.
          </>,
          <>
            For mobile: <strong className="font-semibold text-slate-800">Expo Go</strong> (SDK 58) or a development
            build, or an iOS/Android emulator / web browser.
          </>,
          <>
            Optional: the Supabase CLI for pushing migrations from the terminal. Everything can also be applied by
            hand in the SQL Editor.
          </>,
        ]}
      />

      <H2 id="steps">Run the stack</H2>
      <Steps>
        <Step title="Install workspace dependencies" meta="repo root">
          <p>From the repository root, install dependencies for every workspace:</p>
          <CodeBlock language="bash" code={`npm install`} />
        </Step>

        <Step title="Provision the database" meta="packages/database">
          <p>
            Create a Supabase project, then run the five migration files in filename order and finally the seed. In
            the Dashboard, open <strong className="text-slate-800">SQL Editor</strong> and execute each file from{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-teal-800">packages/database/supabase/migrations/</code>:
          </p>
          <Table
            columns={['Order', 'File', 'What it creates']}
            rows={[
              ['1', <code key="c" className="font-mono text-[12px] text-teal-800">schema.sql</code>, 'Enums, 10 tables, indexes and the audit trigger function'],
              ['2', <code key="c" className="font-mono text-[12px] text-teal-800">rls.sql</code>, 'is_entity_member / has_entity_role helpers and every RLS policy'],
              ['3', <code key="c" className="font-mono text-[12px] text-teal-800">rpc_triggers.sql</code>, 'post_journal_entry, create_entity_with_default_coa, auto_post_approved_expense'],
              ['4', <code key="c" className="font-mono text-[12px] text-teal-800">views.sql</code>, 'Trial Balance, P&L, VAT summary and Balance Sheet views'],
              ['5', <code key="c" className="font-mono text-[12px] text-teal-800">storage_realtime.sql</code>, 'Private receipts bucket, storage policies, Realtime publication and grants'],
              ['6', <code key="c" className="font-mono text-[12px] text-teal-800">seed.sql</code>, 'Demo users, two entities, COA, projects, journals, shifts and claims'],
            ]}
          />
          <p>With the Supabase CLI you can push or reset instead:</p>
          <CodeBlock
            language="bash"
            filename="terminal"
            code={`# Link once, then push migrations (seed is separate)
supabase link --project-ref <your-project-ref> --workdir packages/database
npm run db:push

# Or run a full local stack (Docker required)
npm run db:start
npm run db:reset   # applies migrations + seed.sql`}
          />
          <Callout type="warning" title="Never seed production">
            <p>
              <code className="font-mono text-[12px]">seed.sql</code> inserts users directly into{' '}
              <code className="font-mono text-[12px]">auth.users</code> with the known password{' '}
              <code className="font-mono text-[12px]">Demo@1234</code> for convenience on local and staging projects.
              For production, create users through Supabase Auth and let new accounts onboard themselves.
            </p>
          </Callout>
        </Step>

        <Step title="Create environment files" meta="web + mobile">
          <p>
            Each client has its own env file. Use the project URL and publishable key from{' '}
            <strong className="text-slate-800">Project Settings → API Keys</strong>.
          </p>
          <CodeBlock
            language="env"
            filename="apps/web/.env.local"
            code={`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
# Older projects can use the anon key instead:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>`}
          />
          <CodeBlock
            language="env"
            filename="apps/mobile/.env"
            code={`EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
# EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>`}
          />
          <P>
            If the web env is missing, the login page shows a <strong className="text-slate-800">Supabase not
            configured</strong> banner and the app cannot reach a backend. Mobile shows the equivalent configuration
            message inside its login screen.
          </P>
        </Step>

        <Step title="Start the web portal" meta="port 3000">
          <CodeBlock language="bash" code={`npm run dev          # http://localhost:3000`} />
          <p>
            The root <code className="font-mono text-[12px]">dev</code> script forwards to{' '}
            <code className="font-mono text-[12px]">apps/web</code>. Open{' '}
            <code className="font-mono text-[12px]">http://localhost:3000</code> — unauthenticated visitors are routed
            to <code className="font-mono text-[12px]">/login</code>.
          </p>
        </Step>

        <Step title="Start the mobile app" meta="Expo">
          <CodeBlock
            language="bash"
            code={`npm run start -w @nexledger/mobile      # Expo dev server (QR)
npm run android -w @nexledger/mobile    # Android
npm run ios -w @nexledger/mobile        # iOS (macOS)
npm run web -w @nexledger/mobile        # Web preview`}
          />
          <p>
            The mobile app is built with Expo SDK 58 and React Navigation. It reads its env from{' '}
            <code className="font-mono text-[12px]">apps/mobile/.env</code>; restart Expo after changing it.
          </p>
        </Step>

        <Step title="Sign in and explore" meta="demo data">
          <p>Use a seeded account to see both roles and both entities immediately:</p>
          <Table
            columns={['Email', 'Password', 'Membership']}
            rows={[
              [<code key="e" className="font-mono text-[12px] text-teal-800">aisha@nexledger.demo</code>, 'Demo@1234', 'Owner in both entities'],
              [<code key="e" className="font-mono text-[12px] text-teal-800">omar@nexledger.demo</code>, 'Demo@1234', 'Project Manager (Pulse) / Finance Admin (NexLedger Consulting)'],
              [<code key="e" className="font-mono text-[12px] text-teal-800">priya@nexledger.demo</code>, 'Demo@1234', 'Field Staff (Pulse Event Activations)'],
              [<code key="e" className="font-mono text-[12px] text-teal-800">daniel@nexledger.demo</code>, 'Demo@1234', 'Field Staff (Pulse Event Activations)'],
            ]}
          />
          <p>
            To test onboarding, sign up with a brand-new email. The user has no memberships and is guided to create
            their first entity, seeded with the default UAE chart of accounts.
          </p>
        </Step>
      </Steps>

      <H2 id="verify">Verify the end-to-end loop</H2>
      <List
        ordered
        items={[
          <>
            <strong className="text-slate-800">Dashboard loads</strong> with KPIs, charts and approval queue from
            Supabase (seed data).
          </>,
          <>
            <strong className="text-slate-800">Submit a claim</strong> as Priya on mobile (or the web claims page) with
            a receipt photo. It lands in the private <code className="font-mono text-[12px]">receipts</code> bucket.
          </>,
          <>
            <strong className="text-slate-800">Approve as Aisha or Omar</strong> from Approvals. Watch the entry appear
            in the General Ledger with reference type <code className="font-mono text-[12px]">EXPENSE_CLAIM</code>.
          </>,
          <>
            <strong className="text-slate-800">Open Reports</strong> — Trial Balance, P&amp;L, Balance Sheet and VAT
            summary update immediately from the posted journal.
          </>,
          <>
            <strong className="text-slate-800">Watch realtime</strong>: with web and mobile open side by side, an
            approval on one invalidates queries on the other within a moment.
          </>,
        ]}
      />

      <H2 id="scripts">Root scripts</H2>
      <Table
        columns={['Command', 'Description']}
        rows={[
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run dev</code>, 'Start the Next.js web portal on port 3000'],
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run build</code>, 'Production build of the web portal'],
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run start</code>, 'Serve the production web build'],
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run typecheck</code>, 'TypeScript check for the web app'],
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run db:push / db:reset / db:start</code>, 'Supabase CLI shortcuts targeting packages/database'],
          [<code key="c" className="font-mono text-[12px] text-teal-800">npm run dev -w @nexledger/storybook</code>, 'Start this documentation site on port 3001'],
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/project-structure', title: 'Project Structure', description: 'Tour the monorepo folders and conventions.', icon: Boxes },
          { href: '/docs/supabase', title: 'Supabase Integration', description: 'Understand env validation, clients and realtime.', icon: Database },
          { href: '/docs/database', title: 'Database Schema', description: 'See every table and relationship.', icon: Layers },
          { href: '/docs/security', title: 'Security & RLS', description: 'How access is enforced in Postgres.', icon: ShieldCheck },
        ]}
      />
    </>
  );
}

/* ============================= ProjectStructure =========================== */

const TREE = `nexledger/
├── apps/
│   ├── web/                     Next.js 16 portal (App Router, React 19, Tailwind v4)
│   │   ├── public/              favicon + app icons
│   │   └── src/
│   │       ├── app/             (app) routes, login, layout, globals.css
│   │       ├── components/      shell, dashboards, dialogs, charts, ui/*
│   │       ├── hooks/           use-realtime, use-claim-actions
│   │       ├── lib/             api/*, app-context, queries, supabase
│   │       └── store/           ui store
│   ├── mobile/                  Expo SDK 58 app (React Navigation 7)
│   │   ├── App.tsx              providers, root stack, role-aware tabs
│   │   ├── assets/              icons, splash, adaptive icon
│   │   └── src/
│   │       ├── components/      ui, fields, charts, TopBar, sheets
│   │       ├── context/         AppContext, ToastContext
│   │       ├── lib/             supabase, api, queries, realtime, format
│   │       ├── navigation/      types.ts
│   │       ├── screens/         Login, Dashboard, Claims, Ledger, ...
│   │       └── theme.ts         design tokens mirrored from web
│   └── storybook/               This documentation site (Next.js 16)
│       ├── assets/              source screenshots (web + mobile)
│       ├── scripts/             sync-assets.mjs → public/assets
│       └── src/                 docs shell, content pages, components
├── packages/
│   ├── shared/                  @nexledger/shared — types, RBAC, zod, accounting
│   │   └── src/                 types, permissions, currency, accounting, schemas
│   └── database/                Supabase project config + SQL
│       └── supabase/
│           ├── migrations/      schema, rls, rpc_triggers, views, storage_realtime
│           ├── seed.sql         demo users, entities, projects, journals, claims
│           └── config.toml
├── package.json                 npm workspaces + root scripts
└── README.md`;

export function ProjectStructurePage() {
  return (
    <>
      <Lead>
        The repository is an npm-workspaces monorepo with three apps and two packages. Workspace code is consumed at
        the source level — there is no separate build or publish step for{' '}
        <code className="font-mono text-[0.88em] text-teal-800">@nexledger/shared</code>.
      </Lead>

      <H2 id="tree">Monorepo layout</H2>
      <CodeBlock language="text" filename="repository tree" code={TREE} showLineNumbers />

      <H2 id="workspaces">Workspace packages</H2>
      <Table
        columns={['Workspace', 'Location', 'Role']}
        rows={[
          [
            <code key="c" className="font-mono text-[12px] text-teal-800">@nexledger/web</code>,
            <code key="l" className="font-mono text-[12px]">apps/web</code>,
            'Next.js 16 management portal for owners, finance admins and project managers',
          ],
          [
            <code key="c" className="font-mono text-[12px] text-teal-800">@nexledger/mobile</code>,
            <code key="l" className="font-mono text-[12px]">apps/mobile</code>,
            'Expo SDK 58 / React Native field and manager app using React Navigation 7',
          ],
          [
            <code key="c" className="font-mono text-[12px] text-teal-800">@nexledger/storybook</code>,
            <code key="l" className="font-mono text-[12px]">apps/storybook</code>,
            'This Next.js documentation application — architecture, design, flows and screenshot galleries',
          ],
          [
            <code key="c" className="font-mono text-[12px] text-teal-800">@nexledger/shared</code>,
            <code key="l" className="font-mono text-[12px]">packages/shared</code>,
            'Domain types, RBAC matrix, currency helpers, zod schemas and accounting engine',
          ],
          [
            <code key="c" className="font-mono text-[12px] text-teal-800">@nexledger/database</code>,
            <code key="l" className="font-mono text-[12px]">packages/database</code>,
            'Supabase config, ordered SQL migrations, seed data and database README',
          ],
        ]}
      />

      <H2 id="shared-package">The shared package is source-only</H2>
      <P>
        <code className="font-mono text-[12px] text-teal-800">packages/shared/package.json</code> points its main entry
        at <code className="font-mono text-[12px] text-teal-800">./src/index.ts</code>. The web app includes{' '}
        <code className="font-mono text-[12px] text-teal-800">@nexledger/shared</code> in Next&apos;s{' '}
        <code className="font-mono text-[12px] text-teal-800">transpilePackages</code>, and Metro resolves it for
        React Native from the workspace root. Edit a type or schema once and both clients pick it up on the next
        refresh.
      </P>
      <List
        items={[
          <>
            <strong className="text-slate-800">types.ts</strong> — interfaces that mirror the SQL schema: entities,
            accounts, journal entries and lines, projects, shifts, claims, audit logs and report rows.
          </>,
          <>
            <strong className="text-slate-800">permissions.ts</strong> — the 12 permissions and{' '}
            <code className="font-mono text-[12px]">can(role, permission)</code>, plus role labels and descriptions.
          </>,
          <>
            <strong className="text-slate-800">currency.ts</strong> — <code className="font-mono text-[12px]">round2</code>,{' '}
            <code className="font-mono text-[12px]">round6</code>, currency list with indicative AED rates, and{' '}
            <code className="font-mono text-[12px]">formatMoney</code>.
          </>,
          <>
            <strong className="text-slate-800">accounting.ts</strong> — default UAE chart of accounts,{' '}
            <code className="font-mono text-[12px]">validateJournalLines</code>,{' '}
            <code className="font-mono text-[12px]">buildClaimJournalLines</code> and report computations.
          </>,
          <>
            <strong className="text-slate-800">schemas.ts</strong> — zod validation for login, sign-up, entity,
            account, claim, journal, project and shift forms.
          </>,
        ]}
      />
      <P>
        Read the full module reference in <InlineLink href="/docs/shared-package">Shared Package</InlineLink>.
      </P>

      <H2 id="database-package">Database package</H2>
      <Table
        columns={['Path', 'Purpose']}
        rows={[
          ['packages/database/supabase/migrations/schema.sql', 'Enums, 10 tables, indexes, profile sync trigger and audit trigger function'],
          ['packages/database/supabase/migrations/rls.sql', 'is_entity_member / has_entity_role plus every row-level security policy'],
          ['packages/database/supabase/migrations/rpc_triggers.sql', 'post_journal_entry, create_entity_with_default_coa and auto_post_approved_expense trigger'],
          ['packages/database/supabase/migrations/views.sql', 'view_trial_balance, view_profit_and_loss, view_vat_summary, view_balance_sheet'],
          ['packages/database/supabase/migrations/storage_realtime.sql', 'Private receipts bucket, storage object policies, Realtime publication and grants'],
          ['packages/database/supabase/seed.sql', 'Demo auth users, profiles, memberships, two entities with COA, projects, journals, shifts and claims'],
          ['packages/database/supabase/config.toml', 'Supabase CLI project configuration'],
        ]}
      />

      <H2 id="conventions">Conventions worth knowing</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Supabase only.</strong> Both clients talk to a single{' '}
            <code className="font-mono text-[12px]">Backend</code> contract implemented by Supabase; there is no
            localStorage or browser mock backend.
          </>,
          <>
            <strong className="text-slate-800">Text input refs are typed as</strong>{' '}
            <code className="font-mono text-[12px]">React.ComponentRef&lt;typeof TextInput&gt;</code> on React Native
            0.88, and <code className="font-mono text-[12px]">Modal.onRequestClose</code> handlers use block bodies for
            strict lint/type rules.
          </>,
          <>
            <strong className="text-slate-800">No Expo Router.</strong> Mobile navigation is built exclusively with
            React Navigation 7 (<code className="font-mono text-[12px]">native-stack</code> and{' '}
            <code className="font-mono text-[12px]">bottom-tabs</code>).
          </>,
          <>
            <strong className="text-slate-800">Design tokens flow one way.</strong> Web tokens live in{' '}
            <code className="font-mono text-[12px]">apps/web/src/app/globals.css</code>; mobile mirrors the same
            palette and geometry in <code className="font-mono text-[12px]">apps/mobile/src/theme.ts</code>. This docs
            site follows the same tokens.
          </>,
          <>
            <strong className="text-slate-800">Config lives per app.</strong> TypeScript configs extend nothing
            shared; <code className="font-mono text-[12px]">baseUrl</code> was removed for TypeScript 6 compatibility.
          </>,
          <>
            <strong className="text-slate-800">Screenshots are synced, not duplicated.</strong> Put new images in{' '}
            <code className="font-mono text-[12px]">apps/storybook/assets/</code>; the docs{' '}
            <code className="font-mono text-[12px]">predev</code>/<code className="font-mono text-[12px]">prebuild</code>{' '}
            script copies them into <code className="font-mono text-[12px]">public/assets</code>.
          </>,
        ]}
      />

      <H2 id="scripts-reference">Scripts by workspace</H2>
      <Table
        columns={['Workspace', 'Command', 'What it does']}
        rows={[
          ['web', <code key="c" className="font-mono text-[12px] text-teal-800">npm run dev -w @nexledger/web</code>, 'Next dev server on port 3000'],
          ['web', <code key="c" className="font-mono text-[12px] text-teal-800">npm run build / start / typecheck -w @nexledger/web</code>, 'Build, serve and type-check the portal'],
          ['mobile', <code key="c" className="font-mono text-[12px] text-teal-800">npm run start -w @nexledger/mobile</code>, 'Expo dev server with QR code'],
          ['mobile', <code key="c" className="font-mono text-[12px] text-teal-800">npm run typecheck / export:web -w @nexledger/mobile</code>, 'Type check and production web bundle smoke test'],
          ['storybook', <code key="c" className="font-mono text-[12px] text-teal-800">npm run dev -w @nexledger/storybook</code>, 'Docs site on port 3001 (assets synced automatically)'],
          ['storybook', <code key="c" className="font-mono text-[12px] text-teal-800">npm run build / typecheck -w @nexledger/storybook</code>, 'Build and type-check this documentation app'],
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/architecture', title: 'System Architecture', description: 'See how the packages cooperate at runtime.', icon: Layers },
          { href: '/docs/web-app', title: 'Web App', description: 'Dive into the Next.js portal internals.', icon: Monitor },
          { href: '/docs/mobile-app', title: 'Mobile App', description: 'Dive into the Expo / React Navigation app.', icon: Smartphone },
          { href: '/docs/design-system', title: 'Design System', description: 'Tokens, components and interaction patterns.', icon: Palette },
        ]}
      />
    </>
  );
}
