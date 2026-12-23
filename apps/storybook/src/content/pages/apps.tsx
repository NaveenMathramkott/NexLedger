import {
  Bell,
  BookOpen,
  Boxes,
  Database,
  Eye,
  FileText,
  Layers,
  LayoutGrid,
  Lock,
  Monitor,
  Package,
  Palette,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Workflow,
  Zap,
} from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { ScreenshotGallery } from '@/components/docs/gallery';
import { MobileNavDiagram, SharedPackageDiagram } from '@/components/docs/diagrams';
import {
  Callout,
  Code,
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

/* ================================== Web app =============================== */

export function WebAppPage() {
  return (
    <>
      <Lead>
        The web portal (<Code>apps/web</Code>) is the full management experience: a Next.js 16 App Router application
        with React 19, Tailwind CSS v4, Radix primitives, TanStack Table, Recharts and React Hook Form. It is where
        finance teams post journals, review claims, manage the chart of accounts and file VAT — while field staff can
        still submit claims and clock shifts from the browser.
      </Lead>

      <H2 id="architecture">App Router structure</H2>
      <P>
        All authenticated pages live under a route group with a shared layout that gates access and renders the app
        shell. The login page sits outside the group, and the root page simply redirects to{' '}
        <Code>/dashboard</Code>.
      </P>
      <CodeBlock
        language="text"
        filename="apps/web/src/app"
        code={`src/app/
├── layout.tsx               Root metadata + icons, fonts, globals.css
├── page.tsx                 redirect('/dashboard')
├── globals.css              Tailwind v4 imports + theme tokens (colors, radius, charts)
├── login/
│   └── page.tsx             Sign in + create account (Supabase connected badge, password toggles)
└── (app)/
    ├── layout.tsx           Auth gate → loading / no-memberships onboarding / AppShell
    ├── dashboard/page.tsx
    ├── claims/page.tsx
    ├── approvals/page.tsx
    ├── ledger/page.tsx
    ├── ledger/new/page.tsx
    ├── accounts/page.tsx
    ├── reports/page.tsx
    ├── projects/page.tsx
    ├── workforce/page.tsx
    ├── audit/page.tsx
    └── settings/page.tsx`}
      />
      <P>
        The <Code>(app)/layout.tsx</Code> client layout calls <Code>useApp()</Code>. While loading it shows a branded
        loader; if there is no auth context it replaces the route with <Code>/login</Code>; if the user has zero
        memberships it renders a welcome panel with a <strong>Create my first entity</strong> dialog and a sign-out
        button. Otherwise it renders <Code>&lt;AppShell&gt;</Code>.
      </P>
      <CodeBlock
        language="tsx"
        filename="apps/web/src/app/(app)/layout.tsx (gate)"
        code={`if (loading || !auth) return <FullScreenLoader />;

if (memberships.length === 0) {
  return (
    <div className="bg-grid flex min-h-screen items-center justify-center bg-background p-4">
      {/* Welcome panel + <CreateEntityDialog /> + sign out */}
    </div>
  );
}

return <AppShell>{children}</AppShell>;`}
      />

      <H2 id="routes">Route map and access</H2>
      <Table
        minWidthClass="min-w-[820px]"
        columns={['Route', 'Page', 'Who can open it', 'Highlights']}
        rows={[
          [<Code key="r">/login</Code>, 'Auth', 'Signed-out visitors', 'Sign in / create account toggle, Supabase connection check, show/hide password'],
          [<Code key="r">/dashboard</Code>, 'Dashboard', 'All roles', 'Role-aware: ManagerDashboard for owner/finance/PM, StaffDashboard for field staff'],
          [<Code key="r">/claims</Code>, 'Expense Claims', 'All roles (staff see own)', 'Submit claim dialog, receipt upload, status filters, review actions for managers, CSV export'],
          [<Code key="r">/approvals</Code>, 'Approval Command Center', <Code key="p">review_claims</Code>, 'Pending / reviewed / all tabs, receipt preview, journal preview, approve, reject with reason, mark paid'],
          [<Code key="r">/ledger</Code>, 'General Ledger', <Code key="p">view_ledger</Code>, 'Posted entries with line details, FX info, source badges, filters and CSV export'],
          [<Code key="r">/ledger/new</Code>, 'New Journal Entry', <Code key="p">manage_ledger</Code>, 'Journal builder with templates, multi-currency lines and live balance validation'],
          [<Code key="r">/accounts</Code>, 'Chart of Accounts', 'All members view; add needs manage_accounts', 'Grouped by type with live balances from view_trial_balance; add account dialog'],
          [<Code key="r">/reports</Code>, 'Financial Reports', <Code key="p">view_reports</Code>, 'Trial Balance, P&amp;L, Balance Sheet, VAT summary; filters, charts, CSV exports'],
          [<Code key="r">/projects</Code>, 'Projects &amp; Campaigns', 'All members view; create needs manage_projects', 'Budget utilisation, approved/pending spend, team avatars, shift counts, new project dialog'],
          [<Code key="r">/workforce</Code>, 'Workforce &amp; Shifts', 'View scoped by role; manage needs manage_shifts', 'Schedule shifts, clock in/out with GPS for own shifts, complete/cancel as manager, sales &amp; notes'],
          [<Code key="r">/audit</Code>, 'Audit Trail', <Code key="p">view_audit</Code>, 'Append-only log with search, table/action filters and old/new JSON snapshots'],
          [<Code key="r">/settings</Code>, 'Settings', 'All members; member management needs manage_members', 'Entity profile, entity switcher, team role management, permission matrix, env info'],
        ]}
      />
      <Callout type="note" title="Guarded pages render a friendly no-access state">
        <p>
          Pages with a page-level permission (<Code>/approvals</Code>, <Code>/ledger</Code>, <Code>/reports</Code>,{' '}
          <Code>/audit</Code>) check <Code>can(activeRole, permission)</Code> and render <Code>&lt;NoAccess /&gt;</Code>{' '}
          when denied. Navigation items are also filtered, so users rarely reach a guarded page by accident.
        </p>
      </Callout>

      <H2 id="app-shell">App shell and navigation</H2>
      <P>
        <Code>AppShell</Code> draws a fixed dark navy sidebar on desktop (collapsible drawer on mobile via a small
        Zustand UI store) and a top bar with the page title, entity switcher, approval badge, and profile menu. The
        navigation is grouped into <strong>Overview</strong>, <strong>Finance</strong>,{' '}
        <strong>Operations</strong> and <strong>Governance</strong>:
      </P>
      <CodeBlock
        language="tsx"
        filename="apps/web/src/components/app-shell.tsx (nav excerpt)"
        code={`const NAV = [
  { group: 'Overview', items: [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ]},
  { group: 'Finance', items: [
    { href: '/approvals', label: 'Approvals', icon: Inbox, permission: 'review_claims', badge: 'approvals' },
    { href: '/claims', label: 'Expense Claims', icon: ReceiptText },
    { href: '/ledger', label: 'General Ledger', icon: BookOpen, permission: 'view_ledger', exact: true },
    { href: '/ledger/new', label: 'New Journal Entry', icon: BookOpen, permission: 'manage_ledger', hideInNav: true },
    { href: '/accounts', label: 'Chart of Accounts', icon: ListTree },
    { href: '/reports', label: 'Financial Reports', icon: BarChart3, permission: 'view_reports' },
  ]},
  // Operations: /projects, /workforce. Governance: /audit, /settings.
];`}
      />
      <List
        items={[
          <>
            <strong className="text-slate-800">Entity switcher</strong> lists every membership with the role badge and
            highlights the active entity; switching invalidates React Query and refetches all entity-scoped data.
          </>,
          <>
            <strong className="text-slate-800">Approval badge</strong> counts pending submitted claims (only when{' '}
            <Code>review_claims</Code> is allowed) and appears on the sidebar item.
          </>,
          <>
            <strong className="text-slate-800">Profile menu</strong> shows the signed-in user and a sign-out action
            that clears the query cache.
          </>,
          <>
            <strong className="text-slate-800">Realtime</strong> is mounted here via <Code>useRealtimeSync()</Code>, so
            every page benefits from invalidation while the shell is mounted.
          </>,
        ]}
      />

      <H2 id="data-layer">Data layer</H2>
      <P>
        Pages are client components that consume React Query hooks. The API module is split into a written contract
        (<Code>types.ts</Code>), the Supabase implementation (<Code>supabase.ts</Code>) and a single export (
        <Code>index.ts</Code>) so screens never know whether a call is a table query, an RPC or a storage operation.
      </P>
      <CodeBlock
        language="text"
        filename="apps/web/src/lib"
        code={`lib/
├── api/
│   ├── types.ts        Backend interface + MemberWithProfile
│   ├── supabase.ts     supabaseBackend implementation (queries, RPCs, storage)
│   └── index.ts        export const api: Backend = supabaseBackend
├── supabase/client.ts  getSupabase() singleton via @supabase/ssr
├── app-context.tsx     AppProvider / useApp: auth, memberships, active entity
├── queries.ts          useEntityQuery + typed hooks (10 entity queries)
└── utils.ts            cn() helper`} 
      />
      <CodeBlock
        language="ts"
        filename="apps/web/src/lib/queries.ts"
        code={`export function useEntityQuery<T>(key: string, fetcher: (entityId: string) => Promise<T>) {
  const { activeEntityId } = useApp();
  return useQuery({
    queryKey: [key, activeEntityId],
    queryFn: () => fetcher(activeEntityId as string),
    enabled: Boolean(activeEntityId),
  });
}

export const useClaims = () => useEntityQuery('claims', (id) => api.listClaims(id));
export const useJournals = () => useEntityQuery('journals', (id) => api.listJournals(id));`}
      />
      <P>
        Mutations live in dialogs/hooks such as <Code>use-claim-actions.ts</Code>; after a successful write they call{' '}
        <Code>invalidateQueries()</Code> and raise a Sonner toast. The query client sets{' '}
        <Code>staleTime: 10_000</Code>, <Code>retry: 1</Code> and disables refetch-on-focus.
      </P>

      <H2 id="components">Component inventory</H2>
      <Table
        minWidthClass="min-w-[720px]"
        columns={['Area', 'Components', 'Notes']}
        rows={[
          ['Primitives', <Code key="c">ui/button, input, label, card, badge, status-badge, dialog, dropdown-menu, select, separator, skeleton, tabs, table, empty-state</Code>, 'Radix primitives + CVA variants styled with Tailwind tokens'],
          ['Shell', <Code key="c">app-shell, entity-switcher, avatar, page-header, stat-card, charts, data-table, no-access</Code>, 'TanStack Table powers filterable claim/project grids; Recharts renders area/bar/donut visuals'],
          ['Dashboards', <Code key="c">dashboard/manager-dashboard, dashboard/staff-dashboard</Code>, 'Role-aware composition of StatCards, charts, approval queue, journals and audit timeline'],
          ['Claims', <Code key="c">claims/claim-form-dialog, claim-detail-dialog, review-claim-dialog</Code>, 'Receipt upload, VAT auto-calc, journal preview and approval actions'],
          ['Ledger &amp; accounts', <Code key="c">ledger/journal-builder, ledger/journal-detail-dialog, accounts/account-form-dialog</Code>, 'Dynamic debit/credit lines with live base-currency balance check'],
          ['Operations', <Code key="c">projects/project-form-dialog, workforce/shift-form-dialog, create-entity-dialog</Code>, 'RHF + zod forms; entity creation calls the onboarding RPC'],
        ]}
      />

      <H2 id="roles-ux">Role-aware web experience</H2>
      <FeatureGrid>
        <FeatureCard icon={Monitor} title="Manager dashboard" tone="teal">
          Finance/manager KPIs (revenue, net profit &amp; margin, cash, VAT position, pending approvals, receivables),
          revenue vs expenses chart, expense donut, approval queue, recent journals and audit timeline.
        </FeatureCard>
        <FeatureCard icon={Smartphone} title="Field-staff dashboard" tone="emerald">
          A personal workspace: next shift, GPS clock-in/out, claim status summary and one-tap claim submission — the
          same priorities as the mobile home screen.
        </FeatureCard>
        <FeatureCard icon={ReceiptText} title="Claims &amp; approvals" tone="amber">
          Claims grid with CSV export, receipt preview, and a review dialog that shows the exact journal lines approval
          will create before posting.
        </FeatureCard>
        <FeatureCard icon={FileText} title="Ledger &amp; reports" tone="sky">
          Expandable journal lines with FX metadata and source badges, plus four report tabs with charts, period
          filters and CSV download for each.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="forms">Forms and validation</H2>
      <P>
        Every form uses React Hook Form with <Code>zodResolver</Code> and a schema imported from{' '}
        <Code>@nexledger/shared</Code> — login, sign-up, entity, account, claim, journal, project and shift. The login
        page implements a mode switch between <strong>Sign in</strong> and <strong>Create account</strong>; each
        password field has an eye / eye-off toggle button (<Code>type=&quot;button&quot;</Code>,{' '}
        <Code>aria-label</Code>, <Code>aria-pressed</Code>) that switches the input between{' '}
        <Code>password</Code> and <Code>text</Code> without submitting the form.
      </P>
      <List
        items={[
          <>
            <strong className="text-slate-800">Claim form</strong> — selecting a gross amount and currency calculates
            VAT at the entity&apos;s default rate and derives the indicative exchange rate.
          </>,
          <>
            <strong className="text-slate-800">Journal builder</strong> — add/remove lines, choose accounts, enter
            debit or credit, see total debits/credits in base currency and a pass/fail balance banner before
            submitting.
          </>,
          <>
            <strong className="text-slate-800">Inline errors</strong> — zod messages render beneath fields; server
            errors surface through Sonner toasts.
          </>,
        ]}
      />

      <H2 id="permissions-ui">Permission gating in the UI</H2>
      <CodeBlock
        language="tsx"
        filename="example gating pattern"
        code={`const { activeRole } = useApp();

if (!can(activeRole, 'view_reports')) return <NoAccess />; // page-level guard
const canManage = can(activeRole, 'manage_accounts');      // hide/disable create actions
{can(activeRole, 'mark_claims_paid') && <PayButton ... />} // per-action gating`}
      />
      <P>
        UI gating is about clarity, not security. Even if someone bypasses a hidden button, RLS and the RPC role checks
        reject the request.
      </P>

      <H2 id="web-screens">Selected screens</H2>
      <ScreenshotGallery
        items={[
          {
            src: '/assets/webScreens/loginScreen.png',
            alt: 'NexLedger web login screen with sign in form and product highlights',
            title: 'Sign in / Create account',
            caption: 'Split hero with product highlights, Supabase connection badge and show/hide password controls.',
          },
          {
            src: '/assets/webScreens/approvalScreen.png',
            alt: 'NexLedger web approval command center',
            title: 'Approval Command Center',
            caption: 'Pending queue with receipt preview, journal preview and approve / reject / mark-paid actions.',
          },
          {
            src: '/assets/webScreens/generalLedgerScreen.png',
            alt: 'NexLedger web general ledger screen',
            title: 'General Ledger',
            caption: 'Posted journals with expandable lines, reference badges and CSV export.',
          },
          {
            src: '/assets/webScreens/financialReportScreen.png',
            alt: 'NexLedger web financial reports screen',
            title: 'Financial Reports',
            caption: 'Trial Balance, P&L, Balance Sheet and VAT summary with charts and period filters.',
          },
        ]}
      />
      <P>
        See all twelve web screens with captions in the <InlineLink href="/docs/screens/web">Web Screens Gallery</InlineLink>.
      </P>

      <H2 id="extending">Extending the web app</H2>
      <Steps>
        <Step title="Define the backend capability">
          <p>
            Add the method to the <Code>Backend</Code> interface in <Code>lib/api/types.ts</Code>, then implement it in{' '}
            <Code>lib/api/supabase.ts</Code> using tables, RPCs or storage.
          </p>
        </Step>
        <Step title="Add a query hook">
          <p>
            Use <Code>useEntityQuery(&apos;key&apos;, (id) =&gt; api.method(id))</Code> in <Code>lib/queries.ts</Code>{' '}
            so the data is scoped to the active entity and refreshes on invalidation.
          </p>
        </Step>
        <Step title="Build the page or dialog">
          <p>
            Use existing UI primitives and tokens (<Code>bg-card</Code>, <Code>text-muted-foreground</Code>,{' '}
            <Code>rounded-xl</Code>), add a permission check with <Code>can()</Code>, and register the route in{' '}
            <Code>app-shell.tsx</Code> if it belongs in navigation.
          </p>
        </Step>
        <Step title="Verify">
          <p>
            Run <Code>npm run typecheck -w @nexledger/web</Code> and <Code>npm run build -w @nexledger/web</Code>.
          </p>
        </Step>
      </Steps>

      <ContinueReading
        links={[
          { href: '/docs/mobile-app', title: 'Mobile Application', description: 'The Expo companion app and its navigation.', icon: Smartphone },
          { href: '/docs/design-system', title: 'Design System', description: 'Shared visual language, tokens and components.', icon: Palette },
          { href: '/docs/shared-package', title: 'Shared Package', description: 'Types, schemas and accounting used by the portal.', icon: Package },
          { href: '/docs/screens/web', title: 'Web Screens Gallery', description: 'All twelve screens in a lightbox gallery.', icon: LayoutGrid },
        ]}
      />
    </>
  );
}

/* ================================= Mobile app ============================= */

export function MobileAppPage() {
  return (
    <>
      <Lead>
        The mobile app (<Code>apps/mobile</Code>) is the field-workforce and manager companion, built with{' '}
        <strong className="font-semibold text-slate-800">Expo SDK 58</strong>, React Native 0.88 and{' '}
        <strong className="font-semibold text-slate-800">React Navigation 7</strong> — no Expo Router and no
        file-based routing. It shares the Supabase backend and <Code>@nexledger/shared</Code> with the web portal, so
        a claim submitted in the field or a shift clock-in appears on the web instantly.
      </Lead>

      <H2 id="stack">Technology stack</H2>
      <Table
        columns={['Layer', 'Choice']}
        rows={[
          ['Runtime', 'Expo SDK 58 (expo ~58.1.4), React Native 0.88.2, React 19.3, new architecture enabled'],
          ['Navigation', '@react-navigation/native 7 · native-stack 7 · bottom-tabs 7'],
          ['Data', '@supabase/supabase-js 2.121 · @tanstack/react-query 5 · AsyncStorage 2.2 for session persistence'],
          ['Shared logic', '@nexledger/shared (types, can(), zip schemas, currency helpers, accounting engine)'],
          ['UI', '@expo/vector-icons (Feather), expo-linear-gradient, react-native-svg, react-native-safe-area-context'],
          ['Device', 'expo-image-picker (camera / library receipts), expo-location (GPS clock-in/out), expo-haptics, expo-status-bar'],
          ['Fonts &amp; splash', 'expo-font preloads Feather; expo-splash-screen and adaptive icon use navy #0a1c26'],
        ]}
      />

      <H2 id="navigation">Navigation architecture</H2>
      <MobileNavDiagram />
      <P>
        <Code>App.tsx</Code> creates a native stack and a bottom tab navigator, then chooses one of three states based
        on <Code>AppContext</Code>:
      </P>
      <List
        items={[
          <>
            <strong className="text-slate-800">Loading</strong> — branded splash-style loading screen while the session
            and auth context restore from AsyncStorage / Supabase.
          </>,
          <>
            <strong className="text-slate-800">No auth</strong> — <Code>LoginScreen</Code> handles sign in, sign up and
            email-confirmation messaging.
          </>,
          <>
            <strong className="text-slate-800">No memberships</strong> — a single-screen onboarding stack opens{' '}
            <Code>CreateEntityScreen</Code> with <Code>onboarding: true</Code>.
          </>,
          <>
            <strong className="text-slate-800">Workspace</strong> — the main stack renders <Code>Tabs</Code> plus
            detail and form screens. Navigator <Code>key</Code> values (<Code>app-&lt;userId&gt;</Code>) reset
            navigation state on sign-out/sign-in.
          </>,
        ]}
      />
      <CodeBlock
        language="tsx"
        filename="apps/mobile/App.tsx (role-aware tabs)"
        code={`function MainTabs() {
  const { activeRole } = useApp();
  const showApprovals = can(activeRole, 'review_claims');
  const showLedger = can(activeRole, 'view_ledger');
  return (
    <Tab.Navigator tabBar={(props) => <PolishedTabBar {...props} />} screenOptions={{ headerShown: false, lazy: true }}>
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Claims" component={ClaimsScreen} />
      {showApprovals ? <Tab.Screen name="Approvals" component={ApprovalsScreen} /> : null}
      {showLedger ? <Tab.Screen name="Ledger" component={LedgerScreen} /> : null}
      {!showApprovals && !showLedger ? <Tab.Screen name="Shifts" component={WorkforceScreen} /> : null}
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
}`}
      />
      <Table
        columns={['Role', 'Bottom tabs', 'Key stack screens']}
        rows={[
          ['Owner / Finance Admin', 'Home · Claims · Approvals · Ledger · More', 'ClaimDetail, ClaimForm (modal), NewJournal, NewAccount, Reports, Projects, Workforce, Audit, Settings, CreateEntity'],
          ['Project Manager', 'Home · Claims · Approvals · Ledger · More', 'ClaimDetail, ClaimForm, NewJournal*, NewAccount*, Reports, Projects, NewProject, Workforce, NewShift, Audit*, Settings, CreateEntity'],
          ['Field Staff', 'Home · Claims · Shifts · More', 'ClaimDetail, ClaimForm, Reports*, Projects, Settings; ledger/approval tabs and screens hidden'],
        ]}
      />
      <P>
        <span className="text-[12px] text-slate-400">* Screens reachable from More or navigation actions respect the same permission checks; the tab bar hides management areas for field staff, while RLS remains the ultimate gate.</span>
      </P>
      <P>
        The root stack also registers <Code>ClaimDetail</Code>, <Code>ClaimForm</Code> (presented as a modal),{' '}
        <Code>NewJournal</Code>, <Code>NewAccount</Code>, <Code>NewProject</Code>, <Code>NewShift</Code>,{' '}
        <Code>CreateEntity</Code>, <Code>Accounts</Code>, <Code>Reports</Code>, <Code>Projects</Code>,{' '}
        <Code>Workforce</Code>, <Code>Audit</Code> and <Code>Settings</Code> (typed in{' '}
        <Code>src/navigation/types.ts</Code>). Navigation theme colours are derived from <Code>colors</Code> so screen
        backgrounds and headers match the web portal.
      </P>

      <H2 id="screens">Screen map</H2>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['Area', 'Screens (src/screens)', 'What they do']}
        rows={[
          ['Auth &amp; onboarding', <Code key="c">LoginScreen, CreateEntityScreen</Code>, 'Email/password auth with show/hide password, sign-up + confirmation, first-entity creation and COA seeding'],
          ['Dashboard', <Code key="c">DashboardScreen</Code>, 'Navy hero, KPI cards, SVG revenue/expense &amp; VAT charts, approval queue and journals or shift + claim focus for staff'],
          ['Claims', <Code key="c">ClaimsScreen, ClaimFormScreen, ClaimDetailScreen</Code>, 'List/filter/search own or all claims, receipt camera/library upload, VAT &amp; FX fields, timeline, receipt viewer, ledger effect, approve/reject/mark-paid'],
          ['Approvals', <Code key="c">ApprovalsScreen</Code>, 'Permission-gated inbox with pending/reviewed/all tabs, stats, inline approve/reject/mark-paid and confirm sheets'],
          ['Ledger &amp; accounts', <Code key="c">LedgerScreen, NewJournalScreen, AccountsScreen, NewAccountScreen</Code>, 'Posted/draft/void entries with detail sheet; journal builder with templates and live balance; grouped COA with live balances and add-account form'],
          ['Reports', <Code key="c">ReportsScreen</Code>, 'Trial Balance, P&amp;L with period picker and charts, Balance Sheet with equation check, VAT summary'],
          ['Projects &amp; workforce', <Code key="c">ProjectsScreen, NewProjectScreen, WorkforceScreen, NewShiftScreen</Code>, 'Budget bars, spend rollups, staff avatars, optional GPS pin; shift schedule, status/scope filters, GPS clock-in/out, complete/cancel'],
          ['Governance', <Code key="c">AuditScreen, SettingsScreen, MoreScreen</Code>, 'Searchable audit log with before/after JSON; entity profile, memberships, team role picker, permission matrix; More hub with entity switcher and sign-out'],
        ]}
      />

      <H2 id="state">State, data and realtime</H2>
      <P>
        <Code>AppContext</Code> mirrors the web provider: it restores the Supabase session, loads the auth context,
        remembers the active entity per user, refreshes on <Code>AppState</Code> foreground changes and listens to{' '}
        <Code>onAuthStateChange</Code>. Its extra <Code>createEntity(input)</Code> helper calls the RPC, reloads the
        auth context and activates the new entity in one step.
      </P>
      <CodeBlock
        language="ts"
        filename="apps/mobile/src/lib/queries.ts"
        code={`export function useEntityQuery<T>(
  key: string,
  fetcher: (entityId: string) => Promise<T>,
  opts: { enabled?: boolean } = {},
) {
  const { activeEntityId, auth } = useApp();
  return useQuery({
    queryKey: [key, activeEntityId],
    queryFn: () => fetcher(activeEntityId as string),
    enabled: Boolean(activeEntityId) && Boolean(auth) && (opts.enabled ?? true),
    staleTime: 20_000,
    retry: 1,
  });
}

export const useClaims = (enabled = true) =>
  useEntityQuery('claims', (id) => api.listClaims(id), { enabled });`}
      />
      <List
        items={[
          <>
            <strong className="text-slate-800">Pull-to-refresh</strong> — <Code>useRefresh()</Code> wraps React Query
            refetch in a refreshing state for list screens.
          </>,
          <>
            <strong className="text-slate-800">Realtime</strong> — <Code>useRealtimeSync()</Code> in{' '}
            <Code>src/lib/realtime.ts</Code> subscribes to the same three tables on the{' '}
            <Code>nexledger-mobile-operational-sync</Code> channel and invalidates all queries.
          </>,
          <>
            <strong className="text-slate-800">Errors &amp; toasts</strong> — <Code>ToastContext</Code> renders animated
            success/error/info banners; failed queries show retry states.
          </>,
          <>
            <strong className="text-slate-800">Entity switcher</strong> — <Code>TopBar</Code> opens a bottom-sheet
            entity list with role badges; switching updates the active entity and refreshes data.
          </>,
        ]}
      />

      <H2 id="device">Device capabilities</H2>
      <FeatureGrid>
        <FeatureCard icon={ReceiptText} title="Receipt capture" tone="teal">
          <Code>expo-image-picker</Code> launches the camera or library. The image is read into an ArrayBuffer and
          uploaded with the correct content type to the private <Code>receipts</Code> bucket at{' '}
          <Code>{'{entity_id}/{user_id}/{timestamp}-{name}'}</Code>.
        </FeatureCard>
        <FeatureCard icon={Tablet} title="GPS attendance" tone="emerald">
          <Code>expo-location</Code> requests foreground permission, takes a balanced-accuracy fix, and falls back to a
          recent last-known position. Failures return <Code>null</Code> so clock-in still works without blocking.
        </FeatureCard>
        <FeatureCard icon={Sparkles} title="Tactile UI" tone="violet">
          <Code>expo-haptics</Code> adds light feedback on key actions; <Code>expo-linear-gradient</Code> powers the
          navy/teal hero; Feather icons are preloaded with <Code>expo-font</Code>.
        </FeatureCard>
        <FeatureCard icon={Layers} title="Charts without a chart library" tone="amber">
          <Code>react-native-svg</Code> renders the bar and donut charts in <Code>src/components/charts.tsx</Code>, keeping
          the bundle small and the palette identical to Recharts on the web.
        </FeatureCard>
      </FeatureGrid>
      <CodeBlock
        language="ts"
        filename="apps/mobile/src/lib/api.ts (receipt upload excerpt)"
        code={`if (receipt) {
  const fileName = sanitizeFilename(receipt.fileName || \`receipt-\${Date.now()}.jpg\`);
  const path = \`\${entityId}/\${userId}/\${Date.now()}-\${fileName}\`;
  const response = await fetch(receipt.uri);
  const buffer = await response.arrayBuffer();
  const contentType = receipt.mimeType || 'image/jpeg';
  const { error } = await sb.storage
    .from('receipts')
    .upload(path, buffer, { upsert: false, contentType });
  if (error) throw new Error(\`Receipt upload failed: \${error.message}\`);
  receiptPath = path;
}`}
      />
      <CodeBlock
        language="ts"
        filename="apps/mobile/src/lib/location.ts"
        code={`export async function captureLocation(): Promise<GeoPoint | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    } catch {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
      return last ? { latitude: last.coords.latitude, longitude: last.coords.longitude } : null;
    }
  } catch {
    return null;
  }
}`}
      />

      <H2 id="ux">Mobile UX patterns</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Custom tab bar</strong> — pill highlight behind the active icon,
            Feather glyphs, safe-area aware bottom padding and accessible labels.
          </>,
          <>
            <strong className="text-slate-800">Bottom sheets for pickers</strong> — entity switcher, account/ project/
            staff pickers and calendar date selection are custom animated sheets, not cramped native pickers.
          </>,
          <>
            <strong className="text-slate-800">Confirm sheets</strong> — destructive or financial actions (approve &amp;
            post, mark paid, reject) ask for confirmation with context before mutating.
          </>,
          <>
            <strong className="text-slate-800">Skeletons &amp; empty states</strong> — lists show skeleton placeholders
            while loading and friendly empty/error cards with a retry or primary action.
          </>,
          <>
            <strong className="text-slate-800">Pull-to-refresh</strong> — every data screen supports swipe-down refetch
            in addition to realtime updates.
          </>,
        ]}
      />

      <H2 id="mobile-screens">Selected screens</H2>
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/loginScreen.png',
            alt: 'NexLedger mobile login screen',
            title: 'Sign in / Sign up',
            caption: 'Branded navy hero with password visibility toggle and mode switch.',
          },
          {
            src: '/assets/mobileScreens/homeScreen.png',
            alt: 'NexLedger mobile home dashboard',
            title: 'Dashboard',
            caption: 'Role-aware KPIs, quick actions and operational summaries.',
          },
          {
            src: '/assets/mobileScreens/newExpenseClaimScreen.png',
            alt: 'NexLedger mobile new expense claim form',
            title: 'New expense claim',
            caption: 'Receipt capture, VAT, currency and FX rate with project/account pickers.',
          },
          {
            src: '/assets/mobileScreens/newJournalEntryScreen.png',
            alt: 'NexLedger mobile new journal entry screen',
            title: 'New journal entry',
            caption: 'Multi-line journal builder with templates and live balance check.',
          },
          {
            src: '/assets/mobileScreens/workforceAndShiftScreen.png',
            alt: 'NexLedger mobile workforce and shift screen',
            title: 'Workforce &amp; shifts',
            caption: 'Schedules, GPS clock-in/out and reported sales.',
          },
          {
            src: '/assets/mobileScreens/switchEntityScreen.png',
            alt: 'NexLedger mobile entity switcher sheet',
            title: 'Switch entity',
            caption: 'Bottom-sheet workspace switcher with per-entity roles.',
          },
          {
            src: '/assets/mobileScreens/teamMemberPermissionScreen.png',
            alt: 'NexLedger mobile team member permissions screen',
            title: 'Team &amp; permissions',
            caption: 'Member role management and the live permission matrix.',
          },
          {
            src: '/assets/mobileScreens/moreScreen.png',
            alt: 'NexLedger mobile more menu screen',
            title: 'More hub',
            caption: 'Access to reports, accounts, projects, audit, settings and entity creation.',
          },
        ]}
      />
      <P>
        See all nineteen mobile screens in the <InlineLink href="/docs/screens/mobile">Mobile Screens Gallery</InlineLink>.
      </P>

      <H2 id="run-mobile">Running and validating</H2>
      <CodeBlock
        language="bash"
        filename="terminal"
        code={`npm run start -w @nexledger/mobile      # Expo dev server (QR for Expo Go / dev build)
npm run android -w @nexledger/mobile
npm run ios -w @nexledger/mobile
npm run web -w @nexledger/mobile        # Metro web preview

npm run typecheck -w @nexledger/mobile  # tsc --noEmit
npm run export:web -w @nexledger/mobile # production bundle smoke test`}
      />
      <Callout type="note" title="Expo env vars are baked at bundle time">
        <p>
          <Code>EXPO_PUBLIC_SUPABASE_URL</Code> and <Code>EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Code> (or the legacy{' '}
          <Code>EXPO_PUBLIC_SUPABASE_ANON_KEY</Code>) are read from <Code>apps/mobile/.env</Code>. Restart Expo after
          editing them. Permissions for camera, photo library and foreground location are declared in{' '}
          <Code>app.json</Code> for iOS and Android.
        </p>
      </Callout>

      <ContinueReading
        links={[
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'Submit a claim on mobile and approve it anywhere.', icon: ReceiptText },
          { href: '/docs/flows/workforce', title: 'Workforce &amp; GPS Flow', description: 'Shift scheduling and GPS clock-in across apps.', icon: Workflow },
          { href: '/docs/screens/mobile', title: 'Mobile Screens Gallery', description: 'All nineteen screens with captions.', icon: LayoutGrid },
          { href: '/docs/design-system', title: 'Design System', description: 'How the mobile theme mirrors the web palette.', icon: Palette },
        ]}
      />
    </>
  );
}

/* ================================ Shared package ========================== */

export function SharedPackagePage() {
  return (
    <>
      <Lead>
        <Code>@nexledger/shared</Code> (<Code>packages/shared/src</Code>) is the single source of truth for domain
        types, access rules, form validation, currency helpers and accounting math shared by web and mobile. It has no
        build step — <Code>package.json</Code> points <Code>main</Code> at <Code>./src/index.ts</Code>.
      </Lead>

      <SharedPackageDiagram />

      <H2 id="modules">Module reference</H2>
      <H3 id="types">types.ts — domain model</H3>
      <P>
        Interfaces mirror the PostgreSQL schema so rows from Supabase can be used directly with minimal mapping.
        Includes <Code>Profile</Code>, <Code>Entity</Code>, <Code>EntityMember</Code>, <Code>Account</Code>,{' '}
        <Code>JournalEntry</Code>, <Code>JournalLine</Code>, <Code>Project</Code>, <Code>WorkforceShift</Code>,{' '}
        <Code>ExpenseClaim</Code>, <Code>AuditLog</Code>, report rows (<Code>TrialBalanceRow</Code>,{' '}
        <Code>ProfitAndLossRow</Code>, <Code>VatSummaryRow</Code>, <Code>BalanceSheet</Code>) and input types for
        creates/posts. It also exports the enum unions and label-ready arrays (<Code>ENTITY_ROLES</Code>,{' '}
        <Code>ACCOUNT_TYPES</Code>, <Code>CLAIM_STATUSES</Code>, <Code>SHIFT_STATUSES</Code>).
      </P>
      <CodeBlock
        language="ts"
        filename="types & membership context snippet"
        code={`export type EntityRole = 'owner' | 'finance_admin' | 'project_manager' | 'field_staff';
export type ClaimStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'paid';

export interface MembershipContext {
  entity: Entity;
  role: EntityRole;
  member_id: string;
}

export interface AuthContext {
  profile: Profile;
  memberships: MembershipContext[];
}`}
      />

      <H3 id="permissions">permissions.ts — RBAC</H3>
      <P>
        Exports the <Code>Permission</Code> union, <Code>can(role, permission)</Code>, <Code>ROLE_LABELS</Code> and{' '}
        <Code>ROLE_DESCRIPTIONS</Code>. Both navigation and page guards call <Code>can()</Code>; the same matrix is
        enforced by RLS. See the full table in <InlineLink href="/docs/security#matrix">Security → Permission
        matrix</InlineLink>.
      </P>
      <CodeBlock
        language="ts"
        code={`import { can, ROLE_LABELS } from '@nexledger/shared';

if (can(activeRole, 'review_claims')) {
  // show Approvals tab / page
}
const label = activeRole ? ROLE_LABELS[activeRole] : '—';`}
      />

      <H3 id="currency">currency.ts — money formatting and FX</H3>
      <Table
        columns={['Export', 'Purpose']}
        rows={[
          [<Code key="c">round2(value)</Code>, 'Round to 2 decimals with epsilon protection; used everywhere for money'],
          [<Code key="c">round6(value)</Code>, 'Round exchange rates to 6 decimals'],
          [<Code key="c">CURRENCIES</Code>, 'AED, USD, EUR, GBP, SAR, INR with label and indicative units per 1 AED'],
          [<Code key="c">indicativeRate(from, base)</Code>, 'Cross rate = base.perAed / from.perAed; 1 for same currency'],
          [<Code key="c">formatMoney(amount, currency, opts)</Code>, 'Intl.NumberFormat output such as “AED 12,480.00”; supports compact and signed display'],
          [<Code key="c">formatRate(rate)</Code>, 'Trimmed 6-decimal exchange rate string'],
        ]}
      />

      <H3 id="accounting">accounting.ts — rules and report math</H3>
      <Table
        minWidthClass="min-w-[720px]"
        columns={['Export', 'Purpose', 'Mirrored server-side']}
        rows={[
          [<Code key="c">DEFAULT_COA</Code>, '11 default account templates with code, name, type and system tag', 'create_entity_with_default_coa()'],
          [<Code key="c">ACCOUNT_TYPE_LABELS / ACCOUNT_TYPE_ORDER</Code>, 'Display labels and grouping order for the chart of accounts', '—'],
          [<Code key="c">makeEntryNumber(prefix, date, hex)</Code>, 'Generates human-readable entry numbers for previews', 'post_journal_entry / trigger numbering'],
          [<Code key="c">validateJournalLines(lines, rate)</Code>, 'Line-level and base-currency balance checks returning totals/error', 'post_journal_entry validation'],
          [<Code key="c">buildClaimJournalLines(claim, accounts)</Code>, 'Preview of Dr expense + Dr Input VAT / Cr staff payable', 'auto_post_approved_expense()'],
          [<Code key="c">monthStart / monthLabel</Code>, 'UTC month bucketing and labels for report periods', 'DATE_TRUNC(&apos;month&apos;, entry_date) in views'],
          [<Code key="c">computeTrialBalance(accounts, entries, lines, entityId)</Code>, 'Pure trial balance calculation over posted entries', 'view_trial_balance'],
          [<Code key="c">computeProfitAndLoss(...)</Code>, 'Monthly revenue/expense totals by account', 'view_profit_and_loss'],
          [<Code key="c">computeVatSummary(...)</Code>, 'Output VAT, input VAT and net VAT due per month', 'view_vat_summary'],
          [<Code key="c">computeBalanceSheet(trialBalance)</Code>, 'Groups assets/liabilities/equity, adds current earnings and checks the equation', 'view_balance_sheet + app logic'],
        ]}
      />

      <H3 id="schemas">schemas.ts — zod validation</H3>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['Schema', 'Type export', 'Key rules']}
        rows={[
          [<Code key="c">loginSchema</Code>, <Code key="t">LoginInput</Code>, 'Email format; password min 6 characters'],
          [<Code key="c">signUpSchema</Code>, <Code key="t">SignUpInput</Code>, 'full_name min 2; valid email; password min 8 characters'],
          [<Code key="c">entitySchema</Code>, <Code key="t">EntityFormInput</Code>, 'Name min 2; currency from CURRENCIES; optional 15-digit UAE TRN'],
          [<Code key="c">accountSchema</Code>, <Code key="t">AccountFormInput</Code>, 'Code 2–20 alphanumerics/hyphen; name min 2; account type enum'],
          [<Code key="c">claimSchema</Code>, <Code key="t">ClaimFormInput</Code>, 'Title, account, date, currency; positive rate and gross; VAT ≥ 0 and ≤ gross'],
          [<Code key="c">journalLineSchema / journalSchema</Code>, <Code key="t">JournalFormInput</Code>, 'At least 2 lines; each has account and non-negative amounts; positive rate'],
          [<Code key="c">projectSchema</Code>, <Code key="t">ProjectFormInput</Code>, 'Name/client min 2; optional lat −90..90, lng −180..180; budget ≥ 0'],
          [<Code key="c">shiftSchema</Code>, <Code key="t">ShiftFormInput</Code>, 'Project, staff, date and times required; end_time must be after start_time'],
        ]}
      />
      <CodeBlock
        language="ts"
        filename="using a shared schema with React Hook Form (web)"
        code={`import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { claimSchema, type ClaimFormInput } from '@nexledger/shared';

const form = useForm<ClaimFormInput>({
  resolver: zodResolver(claimSchema),
  defaultValues: { currency: 'AED', exchange_rate: 1, vat_amount: 0 },
});`}
      />

      <H2 id="integration">How the apps consume it</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Workspace resolution:</strong> <Code>package.json</Code> at the repo
            root lists <Code>apps/*</Code> and <Code>packages/*</Code> as npm workspaces; each app declares{' '}
            <Code>&quot;@nexledger/shared&quot;: &quot;*&quot;</Code>.
          </>,
          <>
            <strong className="text-slate-800">Web:</strong> Next.js lists <Code>@nexledger/shared</Code> in{' '}
            <Code>transpilePackages</Code>, so TypeScript/TSX from the package is compiled by Next with no publish step.
          </>,
          <>
            <strong className="text-slate-800">Mobile:</strong> Metro (configured in <Code>metro.config.js</Code>)
            watches the monorepo and resolves the workspace package from the hoisted <Code>node_modules</Code>.
          </>,
          <>
            <strong className="text-slate-800">Types:</strong> <Code>tsconfig.json</Code> in both apps uses{' '}
            <Code>moduleResolution: bundler</Code>; no path alias is needed for the package.
          </>,
        ]}
      />
      <Callout type="tip" title="Changing shared code">
        <p>
          Update the slice, type or schema here and both clients receive the change on the next refresh — but remember
          to keep <Code>types.ts</Code> and zod rules aligned with <Code>schema.sql</Code> by hand. Server-side
          enforcement still lives in PostgreSQL.
        </p>
      </Callout>

      <ContinueReading
        links={[
          { href: '/docs/accounting-engine', title: 'Accounting Engine', description: 'How the shared computations map to reports.', icon: BookOpen },
          { href: '/docs/security', title: 'Security & RLS', description: 'The permission matrix shared with Postgres.', icon: ShieldCheck },
          { href: '/docs/web-app', title: 'Web Application', description: 'See shared schemas and hooks in action.', icon: Monitor },
          { href: '/docs/mobile-app', title: 'Mobile Application', description: 'See shared types and theme usage in Expo.', icon: Smartphone },
        ]}
      />
    </>
  );
}

/* ================================ Design system =========================== */

const CORE_SWATCHES = [
  { name: 'Primary Teal', token: '--primary', hex: '#0f766e', className: 'bg-[#0f766e]', light: false },
  { name: 'Bright Teal', token: '--ring', hex: '#14b8a6', className: 'bg-[#14b8a6]', light: false },
  { name: 'Success Emerald', token: '--success', hex: '#059669', className: 'bg-[#059669]', light: false },
  { name: 'Success Text', token: 'successText', hex: '#047857', className: 'bg-[#047857]', light: false },
  { name: 'Navy Sidebar / Hero', token: '--sidebar', hex: '#0a1c26', className: 'bg-[#0a1c26]', light: false },
  { name: 'Navy Mid', token: 'navyMid', hex: '#0d2b32', className: 'bg-[#0d2430]', light: false },
  { name: 'Ink / Foreground', token: '--foreground', hex: '#0f1b2d', className: 'bg-[#0f1b2d]', light: false },
  { name: 'Canvas', token: '--background', hex: '#f4f6f8', className: 'bg-[#f4f6f8]', light: true },
  { name: 'Card Surface', token: '--card', hex: '#ffffff', className: 'bg-white', light: true },
  { name: 'Border', token: '--border', hex: '#e3e8ef', className: 'bg-[#e3e8ef]', light: true },
  { name: 'Muted Text', token: '--muted-foreground', hex: '#64748b', className: 'bg-[#64748b]', light: false },
  { name: 'Soft Teal Surface', token: 'primarySoft', hex: '#ecfdf5', className: 'bg-[#ecfdf5]', light: true },
];

const SEMANTIC_TONES = [
  { label: 'Success', bg: 'bg-emerald-50', fg: 'text-emerald-700', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  { label: 'Warning', bg: 'bg-amber-50', fg: 'text-amber-800', border: 'border-amber-200', dot: 'bg-amber-500' },
  { label: 'Danger', bg: 'bg-rose-50', fg: 'text-rose-700', border: 'border-rose-200', dot: 'bg-rose-600' },
  { label: 'Info', bg: 'bg-sky-50', fg: 'text-sky-700', border: 'border-sky-200', dot: 'bg-sky-600' },
  { label: 'Indigo', bg: 'bg-violet-50', fg: 'text-violet-700', border: 'border-violet-200', dot: 'bg-violet-600' },
  { label: 'Purple', bg: 'bg-purple-50', fg: 'text-purple-700', border: 'border-purple-200', dot: 'bg-purple-600' },
  { label: 'Neutral', bg: 'bg-slate-100', fg: 'text-slate-600', border: 'border-slate-200', dot: 'bg-slate-500' },
];

const CHART_COLORS = ['#0d9488', '#f59e0b', '#6366f1', '#f43f5e', '#0ea5e9', '#8b5cf6'];

export function DesignSystemPage() {
  return (
    <>
      <Lead>
        NexLedger has one visual language across web and mobile: deep teal primary actions, dark navy hero and sidebar
        surfaces, a soft slate canvas, crisp white cards and a restrained status palette. Geometry is rounded and
        calm — <Code>rounded-xl</Code> cards, pill badges, tabular numerals for money and soft layered shadows. This
        documentation site uses the same tokens.
      </Lead>

      <H2 id="palette">Brand palette</H2>
      <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CORE_SWATCHES.map((swatch) => (
          <div key={swatch.hex} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className={`flex h-20 items-end p-2.5 ${swatch.className}`}>
              {swatch.light ? (
                <span className="rounded border border-slate-200 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                  {swatch.hex}
                </span>
              ) : (
                <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-white/90">
                  {swatch.hex}
                </span>
              )}
            </div>
            <div className="p-2.5">
              <p className="text-[12px] font-semibold leading-tight text-slate-800">{swatch.name}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">{swatch.token}</p>
            </div>
          </div>
        ))}
      </div>
      <P>
        Teal carries primary actions and active navigation; emerald signals success and approved states; navy anchors
        the login hero, dashboard hero, sidebar and code/terminal surfaces. Amber, rose, sky, violet and purple are
        reserved for status badges, charts and informational accents.
      </P>

      <H3 id="semantic-tones">Semantic tones</H3>
      <div className="my-5 flex flex-wrap gap-2">
        {SEMANTIC_TONES.map((tone) => (
          <span
            key={tone.label}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${tone.bg} ${tone.fg} ${tone.border}`}
          >
            <span className={`size-1.5 rounded-full ${tone.dot}`} />
            {tone.label}
          </span>
        ))}
      </div>

      <H3 id="charts">Chart palette</H3>
      <div className="my-5 flex flex-wrap gap-2">
        {CHART_COLORS.map((hex, i) => (
          <div key={hex} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <span className="size-4 rounded-md" style={{ backgroundColor: hex }} />
            <span className="font-mono text-[11px] text-slate-600">
              chart-{i + 1} · {hex}
            </span>
          </div>
        ))}
      </div>

      <H2 id="tokens">Design tokens</H2>
      <P>
        Web tokens are CSS custom properties declared in <Code>apps/web/src/app/globals.css</Code> and mapped into
        Tailwind&apos;s <Code>@theme inline</Code> so classes like <Code>bg-card</Code>, <Code>text-muted-foreground</Code>{' '}
        and <Code>border-border</Code> resolve automatically. Mobile mirrors the same values in{' '}
        <Code>apps/mobile/src/theme.ts</Code>.
      </P>
      <CodeBlock
        language="css"
        filename="apps/web/src/app/globals.css (tokens)"
        code={`:root {
  --radius: 0.75rem;
  --background: #f4f6f8;  --foreground: #0f1b2d;
  --card: #ffffff;        --card-foreground: #0f1b2d;
  --primary: #0f766e;     --primary-foreground: #ffffff;
  --secondary: #eef2f6;   --secondary-foreground: #152238;
  --muted: #f1f5f9;       --muted-foreground: #64748b;
  --accent: #ecfdf5;      --accent-foreground: #065f46;
  --destructive: #dc2626; --success: #059669;  --warning: #d97706;
  --border: #e3e8ef;      --input: #d9e0ea;    --ring: #14b8a6;
  --sidebar: #0a1c26;     --sidebar-foreground: #e2e8f0;
  --sidebar-accent: #123240; --sidebar-border: #1b3644;
  --chart-1: #0d9488; --chart-2: #f59e0b; --chart-3: #6366f1;
  --chart-4: #f43f5e; --chart-5: #0ea5e9; --chart-6: #8b5cf6;
}`}
      />
      <CodeBlock
        language="ts"
        filename="apps/mobile/src/theme.ts (excerpt)"
        code={`export const colors = {
  bg: '#f4f6f8', surface: '#ffffff', ink: '#0f1b2d', muted: '#64748b',
  border: '#e3e8ef', primary: '#0f766e', primarySoft: '#ecfdf5',
  primaryBright: '#14b8a6', navy: '#0a1c26', navyMid: '#0d2b32',
  success: '#059669', warning: '#d97706', danger: '#dc2626',
  info: '#0284c7', indigo: '#4f46e5', purple: '#7c3aed',
  chart1: '#0d9488', chart2: '#f59e0b', chart3: '#6366f1',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, xxl: 26, full: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;`}
      />
      <Table
        columns={['Token family', 'Web', 'Mobile']}
        rows={[
          ['Radius', <Code key="c">--radius 0.75rem; rounded-lg / xl / 2xl</Code>, <Code key="c">radius.sm 8 → xxl 26, full 999</Code>],
          ['Spacing', 'Tailwind 4px scale', <Code key="c">spacing.xs 4 → xxxl 32</Code>],
          ['Shadows', 'Tailwind shadow-sm / md / xl, custom dialog shadows', <Code key="c">shadow.card (subtle 6px), shadow.floating (10px)</Code>],
          ['Fonts', 'System UI stack + ui-monospace', 'System font; fontWeight tokens 400–800; Feather icon font'],
          ['Numerals', <Code key="c">.num {'{'} font-variant-numeric: tabular-nums {'}'}</Code>, <Code key="c">fontVariant: ['tabular-nums']</Code>],
        ]}
      />

      <H2 id="typography">Typography and hierarchy</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Page titles</strong> — 22–28px semibold, tight tracking; doc pages use
            30–37px.
          </>,
          <>
            <strong className="text-slate-800">Section cards</strong> — compact uppercase overline (10–11px, bold,
            letter-spacing ~0.1em) with a 13–15px semibold title.
          </>,
          <>
            <strong className="text-slate-800">Body &amp; meta</strong> — 13–14.5px regular/medium text in slate-600,
            with slate-900 for emphasis and slate-400 for helper copy.
          </>,
          <>
            <strong className="text-slate-800">Money &amp; numbers</strong> — tabular numerals prevent layout jitter as
            balances update; amounts are formatted with <Code>formatMoney</Code>.
          </>,
          <>
            <strong className="text-slate-800">No external web fonts</strong> — the system font stack keeps the portal
            fast and offline-build friendly; mobile preloads only the Feather icon font.
          </>,
        ]}
      />

      <H2 id="components">Component parity</H2>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['Pattern', 'Web implementation', 'Mobile implementation']}
        rows={[
          ['Buttons', <Code key="c">ui/button.tsx</Code>, <Code key="c">Button in components/ui.tsx (variants, sizes, icons, loading)</Code>],
          ['Cards &amp; KPIs', <Code key="c">ui/card.tsx, stat-card.tsx</Code>, <Code key="c">Card, StatCard, SectionTitle in components/ui.tsx</Code>],
          ['Badges', <Code key="c">ui/badge.tsx, ui/status-badge.tsx</Code>, <Code key="c">Badge + status tone map in ui.tsx</Code>],
          ['Inputs &amp; pickers', <Code key="c">ui/input, label, select; RHF forms</Code>, <Code key="c">Field, Input, PickerField sheet, DateField calendar</Code>],
          ['Dialogs', <Code key="c">ui/dialog.tsx (Radix) with fade/scale animation</Code>, <Code key="c">Modal sheets, ConfirmSheet, RejectClaimModal</Code>],
          ['Data display', <Code key="c">TanStack Table + ui/table, tabs, dropdown-menu</Code>, <Code key="c">FlatList / ScrollView lists, segmented filters, detail sheets</Code>],
          ['Charts', 'Recharts area / bar / donut in charts.tsx', 'SVG bar + donut in components/charts.tsx'],
          ['Feedback', 'Sonner toasts, skeletons, empty-state component', 'ToastContext banners, skeletons, EmptyState, ErrorState'],
          ['Navigation', 'Fixed sidebar groups + top bar entity switcher', 'Custom tab bar + TopBar entity switcher sheet'],
        ]}
      />

      <H2 id="interaction">Interaction &amp; motion patterns</H2>
      <FeatureGrid>
        <FeatureCard icon={Bell} title="Feedback after every action" tone="teal">
          Successful mutations confirm with a toast/banner (&ldquo;Claim approved and posted to the ledger&rdquo;);
          errors explain what to fix. Destructive actions ask for confirmation first.
        </FeatureCard>
        <FeatureCard icon={Lock} title="Dialogs &amp; sheets" tone="emerald">
          Web dialogs animate in with a 180ms scale/fade; mobile sheets slide up with rounded top corners. Both close
          on backdrop tap and Escape/back, and keep the underlying page intact.
        </FeatureCard>
        <FeatureCard icon={Eye} title="Progressive disclosure" tone="sky">
          Tables expand into detail panels or sheets: journal lines, receipt preview, audit JSON and permission matrix
          are shown on demand rather than crammed into rows.
        </FeatureCard>
        <FeatureCard icon={Zap} title="Realtime freshness" tone="amber">
          Query caches invalidate on mutations and on realtime table events, so charts, badges and lists settle to the
          new truth without manual refresh. Pull-to-refresh remains available on mobile.
        </FeatureCard>
      </FeatureGrid>
      <P>
        Motion is restrained: short fades and 2–4px lifts on hover for clickable cards, a 180–260ms scale/slide for
        overlays, and no distracting ambient animation inside the apps. The documentation landing hero is the one
        place with a slow floating screenshot accent.
      </P>

      <H2 id="accessibility">Accessibility notes</H2>
      <List
        items={[
          <>
            Visible <Code>:focus-visible</Code> teal ring on web interactive elements; icon-only buttons carry{' '}
            <Code>aria-label</Code> (for example password visibility toggles expose <Code>aria-pressed</Code>).
          </>,
          <>
            Mobile controls set <Code>accessibilityRole</Code>, <Code>accessibilityLabel</Code> and{' '}
            <Code>accessibilityState</Code>; tab bar items use <Code>hitSlop</Code> for comfortable touch targets.
          </>,
          <>
            Status is communicated with text and colour (badges include labels), not colour alone; cards and tables
            keep strong text contrast against white and tinted surfaces.
          </>,
          <>
            Keyboard support: dialogs close on Escape, the docs search opens with ⌘/Ctrl+K and navigates with arrow keys
            and Enter.
          </>,
        ]}
      />

      <H2 id="parity-screens">Web and mobile side by side</H2>
      <ScreenshotGallery
        className="sm:grid-cols-1"
        items={[
          {
            src: '/assets/webScreens/dashboardScreen.png',
            alt: 'Web dashboard styled with the NexLedger design system',
            title: 'Web dashboard',
            caption: 'Soft slate canvas, white KPI cards, teal chart accents and a dark sidebar.',
          },
        ]}
      />
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/homeScreen.png',
            alt: 'Mobile dashboard styled with the NexLedger design system',
            title: 'Mobile dashboard',
            caption: 'The same palette and hierarchy adapted to a single-column, touch-first layout.',
          },
          {
            src: '/assets/mobileScreens/expenseScreen.png',
            alt: 'Mobile claims list styled with badges and cards',
            title: 'Status badges',
            caption: 'Consistent success, warning, danger and info tones across both platforms.',
          },
          {
            src: '/assets/mobileScreens/projectCampaignScreen.png',
            alt: 'Mobile projects list with budget bars',
            title: 'Budget bars',
            caption: 'Teal progress indicators and avatar stacks mirror the web project cards.',
          },
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/web-app', title: 'Web Application', description: 'Routes, shell, forms and feature details.', icon: Monitor },
          { href: '/docs/mobile-app', title: 'Mobile Application', description: 'Expo navigation, screens and device APIs.', icon: Smartphone },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'See the visual language in a real workflow.', icon: ReceiptText },
          { href: '/docs/screens/mobile', title: 'Mobile Screens Gallery', description: 'All nineteen screens in the lightbox viewer.', icon: LayoutGrid },
        ]}
      />
    </>
  );
}
