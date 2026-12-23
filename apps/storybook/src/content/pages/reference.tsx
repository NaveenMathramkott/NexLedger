import {
  AlertCircle,
  BookOpen,
  Camera,
  CheckCircle2,
  Database,
  FileText,
  Globe,
  KeyRound,
  Landmark,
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
  Timer,
  TrendingUp,
  Wallet,
  Workflow,
  Zap,
} from 'lucide-react';
import { ScreenshotGallery, type GalleryItem } from '@/components/docs/gallery';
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
  Table,
} from '@/components/docs/prose';

/* ============================== Web gallery =============================== */

const WEB_FINANCE: GalleryItem[] = [
  {
    src: '/assets/webScreens/dashboardScreen.png',
    alt: 'NexLedger web dashboard for managers with KPI cards, revenue vs expenses chart, approval queue and recent journals',
    title: 'Dashboard — manager / finance view',
    caption:
      'Role-aware landing page: revenue, net profit & margin, cash, VAT position, pending approvals and receivables KPIs with charts, approval queue, recent journals and audit timeline.',
  },
  {
    src: '/assets/webScreens/expenseScreen.png',
    alt: 'NexLedger web field-staff dashboard with next shift, clock-in and claim summary',
    title: 'Dashboard — field staff view',
    caption:
      'Field staff see a personal workspace: next shift, GPS clock-in, claim status summary and one-tap claim submission instead of company-wide finance figures.',
  },
  {
    src: '/assets/webScreens/expenseClaimScreen.png',
    alt: 'NexLedger web expense claims list with filters, status badges and submit dialog',
    title: 'Expense Claims',
    caption:
      'All claims in the active entity with status filters, search, receipt indicator, CSV export and the submit-claim dialog with VAT, FX and receipt upload.',
  },
  {
    src: '/assets/webScreens/approvalScreen.png',
    alt: 'NexLedger web approval command center with pending claims queue and review dialog',
    title: 'Approval Command Center',
    caption:
      'Pending / reviewed / all tabs, receipt preview via signed URL, live journal preview, and approve, reject-with-reason or mark-paid actions for reviewers.',
  },
  {
    src: '/assets/webScreens/generalLedgerScreen.png',
    alt: 'NexLedger web general ledger with posted entries and expandable journal lines',
    title: 'General Ledger',
    caption:
      'Posted journals with expandable debit/credit lines, FX metadata, source badges (e.g. EXPENSE_CLAIM) and CSV export. Guarded by view_ledger.',
  },
  {
    src: '/assets/webScreens/chartOfAccountsScreen.png',
    alt: 'NexLedger web chart of accounts grouped by account type with live balances',
    title: 'Chart of Accounts',
    caption:
      'Accounts grouped by asset, liability, equity, revenue and expense with live balances from view_trial_balance; finance roles can add new accounts.',
  },
  {
    src: '/assets/webScreens/financialReportScreen.png',
    alt: 'NexLedger web financial reports with trial balance, P&L, balance sheet and VAT summary tabs',
    title: 'Financial Reports',
    caption:
      'Four report tabs driven by SQL views — Trial Balance, Profit & Loss, Balance Sheet and VAT Return Summary — with period filters, charts and CSV exports.',
  },
];

const WEB_OPERATIONS: GalleryItem[] = [
  {
    src: '/assets/webScreens/projectScreen.png',
    alt: 'NexLedger web projects and campaigns screen with budgets and spend rollups',
    title: 'Projects & Campaigns',
    caption:
      'Project cards with budget utilisation, approved and pending spend, team avatars, shift counts and optional GPS location; managers can create new projects.',
  },
  {
    src: '/assets/webScreens/shiftAssignScreen.png',
    alt: 'NexLedger web workforce and shift scheduling screen',
    title: 'Workforce & Shifts',
    caption:
      'Schedule grouped by status, coverage statistics, GPS clock-in/out for assigned staff or managers, shift completion with reported sales and field notes.',
  },
  {
    src: '/assets/webScreens/auditTrailScreen.png',
    alt: 'NexLedger web audit trail with searchable before and after JSON snapshots',
    title: 'Audit Trail',
    caption:
      'Append-only audit history for owners and finance admins with search, action/table filters and old/new JSON snapshots of journal entries and expense claims.',
  },
  {
    src: '/assets/webScreens/settingScreen.png',
    alt: 'NexLedger web settings screen with entity profile, team roles and permission matrix',
    title: 'Settings',
    caption:
      'Entity details and base currency, workspace switcher, team role management for owners/finance admins, the live RBAC permission matrix and environment information.',
  },
  {
    src: '/assets/webScreens/loginScreen.png',
    alt: 'NexLedger web sign in and create account page with product highlights and password visibility toggle',
    title: 'Sign in / Create account',
    caption:
      'Split auth screen with navy hero, Supabase connection badge, product highlights and show/hide password toggles on both sign-in and create-account forms.',
  },
];

export function WebScreensPage() {
  return (
    <>
      <Lead>
        All twelve web screens, captured from the Next.js 16 portal running against seeded Supabase data. Click any
        screenshot to open the full-size lightbox viewer; use arrow keys or the buttons to browse. Captions describe
        the feature and the underlying data source for each page.
      </Lead>

      <Callout type="tip" title="Role-aware screens">
        <p>
          The same route can render differently by role. The dashboard switches between the manager dashboard and the
          field-staff dashboard, and buttons such as <strong>Submit claim</strong>, <strong>New journal</strong>,{' '}
          <strong>Approve</strong>, <strong>Add account</strong> or <strong>Manage team</strong> only appear when{' '}
          <Code>can(activeRole, permission)</Code> allows them.
        </p>
      </Callout>

      <H2 id="finance">Overview &amp; finance</H2>
      <ScreenshotGallery items={WEB_FINANCE} />

      <H2 id="operations">Operations, governance &amp; auth</H2>
      <ScreenshotGallery items={WEB_OPERATIONS} />

      <H2 id="walkthrough">Portal walkthrough</H2>
      <Table
        columns={['#', 'Screen', 'Route', 'Key components']}
        rows={[
          ['1', 'Dashboard (manager)', <Code key="c">/dashboard</Code>, 'StatCards, Recharts area/bar/donut, approval queue, recent journals, audit timeline'],
          ['2', 'Dashboard (field staff)', <Code key="c">/dashboard</Code>, 'Next shift card, GPS clock-in/out, claim status summary, quick submit'],
          ['3', 'Expense Claims', <Code key="c">/claims</Code>, 'TanStack Table grid, filters, CSV export, ClaimFormDialog, ClaimDetailDialog'],
          ['4', 'Approval Command Center', <Code key="c">/approvals</Code>, 'Tabs, receipt preview, journal preview, ReviewClaimDialog actions'],
          ['5', 'General Ledger', <Code key="c">/ledger</Code>, 'Expandable entries, JournalDetailDialog, source badges, CSV export'],
          ['6', 'Chart of Accounts', <Code key="c">/accounts</Code>, 'Grouped balances, AccountFormDialog'],
          ['7', 'Financial Reports', <Code key="c">/reports</Code>, 'Tabs, period picker, Recharts charts, CSV exports, balance check'],
          ['8', 'Projects & Campaigns', <Code key="c">/projects</Code>, 'Budget utilisation cards, spend rollups, ProjectFormDialog'],
          ['9', 'Workforce & Shifts', <Code key="c">/workforce</Code>, 'Schedule list, clock in/out, ShiftFormDialog, completion reporting'],
          ['10', 'Audit Trail', <Code key="c">/audit</Code>, 'Search, table/action filters, old/new JSON snapshot panels'],
          ['11', 'Settings', <Code key="c">/settings</Code>, 'Entity profile, team roles, permission matrix, environment info'],
          ['12', 'Sign in / Create account', <Code key="c">/login</Code>, 'Mode switch, RHF + zod, password toggles, Supabase status badge'],
        ]}
      />

      <H2 id="related">Related galleries</H2>
      <P>
        Looking for the field app? Open the <InlineLink href="/docs/screens/mobile">Mobile Screens Gallery</InlineLink>{' '}
        for all nineteen Expo screens. For implementation detail behind these pages, read the{' '}
        <InlineLink href="/docs/web-app">Web Application</InlineLink> guide and the{' '}
        <InlineLink href="/docs/design-system">Design System</InlineLink>.
      </P>

      <ContinueReading
        links={[
          { href: '/docs/screens/mobile', title: 'Mobile Screens Gallery', description: 'All nineteen mobile screens in the lightbox.', icon: Smartphone },
          { href: '/docs/web-app', title: 'Web Application', description: 'Routes, shell, data layer and components behind these screens.', icon: Monitor },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'See the approval screen in the full workflow.', icon: ReceiptText },
          { href: '/docs/design-system', title: 'Design System', description: 'Tokens, palette and components used across both apps.', icon: Palette },
        ]}
      />
    </>
  );
}

/* ============================= Mobile gallery ============================= */

const MOBILE_AUTH: GalleryItem[] = [
  {
    src: '/assets/mobileScreens/loginScreen.png',
    alt: 'NexLedger mobile login and sign up screen with navy hero and password toggle',
    title: 'Login / Sign up',
    caption: 'Navy gradient hero, mode switch, show/hide password, email-confirmation guidance and sign-up metadata.',
  },
  {
    src: '/assets/mobileScreens/switchEntityScreen.png',
    alt: 'NexLedger mobile entity switcher bottom sheet',
    title: 'Switch entity',
    caption: 'Bottom-sheet workspace switcher listing every membership with role badges.',
  },
  {
    src: '/assets/mobileScreens/moreScreen.png',
    alt: 'NexLedger mobile more hub with links to reports, accounts, projects, audit and settings',
    title: 'More hub',
    caption: 'Entry point to Reports, Accounts, Projects, Workforce, Audit, Settings and Create entity.',
  },
];

const MOBILE_DASH: GalleryItem[] = [
  {
    src: '/assets/mobileScreens/homeScreen.png',
    alt: 'NexLedger mobile manager dashboard with KPI cards and chart',
    title: 'Dashboard (manager)',
    caption: 'Navy hero, KPI cards, SVG revenue/expense chart, approval queue and recent journals.',
  },
  {
    src: '/assets/mobileScreens/homeScreenTwo.png',
    alt: 'NexLedger mobile field-staff dashboard with next shift and claim focus',
    title: 'Dashboard (secondary state)',
    caption: 'Shift and claim focus with quick actions for field staff and management summaries.',
  },
];

const MOBILE_CLAIMS: GalleryItem[] = [
  {
    src: '/assets/mobileScreens/expenseScreen.png',
    alt: 'NexLedger mobile claims list with status filters and badges',
    title: 'Claims list',
    caption: 'Filter chips, status badges, search and receipt indicators for own or all claims.',
  },
  {
    src: '/assets/mobileScreens/newExpenseClaimScreen.png',
    alt: 'NexLedger mobile new expense claim form with receipt camera, VAT and currency fields',
    title: 'New claim',
    caption: 'Camera/library receipt capture, account and project pickers, VAT and FX rate validation.',
  },
  {
    src: '/assets/mobileScreens/generalLedgerApprovalExpenseClaimShutter.png',
    alt: 'NexLedger mobile expense claim detail bottom sheet with receipt and ledger effect',
    title: 'Claim detail sheet',
    caption: 'Receipt viewer, timeline, ledger-effect preview and approve/reject/mark-paid controls.',
  },
  {
    src: '/assets/mobileScreens/approvalScreen.png',
    alt: 'NexLedger mobile approvals inbox with pending and reviewed tabs',
    title: 'Approvals',
    caption: 'Permission-gated inbox with pending/reviewed/all tabs and confirm sheets before posting.',
  },
];

const MOBILE_LEDGER: GalleryItem[] = [
  {
    src: '/assets/mobileScreens/generalLedgerScreen.png',
    alt: 'NexLedger mobile general ledger with posted journal entries',
    title: 'General Ledger',
    caption: 'Posted, draft and void entries with detail sheet showing debit/credit lines and FX.',
  },
  {
    src: '/assets/mobileScreens/newJournalEntryScreen.png',
    alt: 'NexLedger mobile new journal entry builder with templates and balance check',
    title: 'New journal entry',
    caption: 'Templates, multi-line debit/credit builder driven by shared validation and post_journal_entry.',
  },
  {
    src: '/assets/mobileScreens/chartOfAccountScreen.png',
    alt: 'NexLedger mobile chart of accounts grouped by type with balances',
    title: 'Chart of accounts',
    caption: 'Grouped accounts with live balances from the trial balance view.',
  },
  {
    src: '/assets/mobileScreens/addLedgerAccountScreen.png',
    alt: 'NexLedger mobile add ledger account form',
    title: 'Add ledger account',
    caption: 'Account code, name and type validated with the shared account schema.',
  },
  {
    src: '/assets/mobileScreens/financialReportScreen.png',
    alt: 'NexLedger mobile financial reports with trial balance, P&L, balance sheet and VAT',
    title: 'Reports',
    caption: 'Trial Balance, P&L with period picker, Balance Sheet with equation check and VAT summary.',
  },
];

const MOBILE_FIELD: GalleryItem[] = [
  {
    src: '/assets/mobileScreens/projectCampaignScreen.png',
    alt: 'NexLedger mobile projects and campaigns list with budget bars',
    title: 'Projects & campaigns',
    caption: 'Budget bars, approved and pending spend, team avatars and optional GPS pin.',
  },
  {
    src: '/assets/mobileScreens/workforceAndShiftScreen.png',
    alt: 'NexLedger mobile workforce shift list with GPS clock in and clock out',
    title: 'Workforce & shifts',
    caption: 'Status and scope filters, GPS clock-in/out, sales and notes reporting.',
  },
  {
    src: '/assets/mobileScreens/scheduleShitScreen.png',
    alt: 'NexLedger mobile schedule shift form with project, staff and time pickers',
    title: 'Schedule shift',
    caption: 'Project, staff, date and time pickers with end-after-start validation.',
  },
  {
    src: '/assets/mobileScreens/auditTrailScreen.png',
    alt: 'NexLedger mobile audit trail with searchable before/after data',
    title: 'Audit trail',
    caption: 'Searchable audit entries with table/action filters and JSON snapshots.',
  },
  {
    src: '/assets/mobileScreens/teamMemberPermissionScreen.png',
    alt: 'NexLedger mobile team member permissions and role matrix',
    title: 'Team & permissions',
    caption: 'Member role pickers and the permission matrix understood by the UI.',
  },
];

export function MobileScreensPage() {
  return (
    <>
      <Lead>
        All nineteen screens from the NexLedger Expo app (<Code>apps/mobile</Code>) captured against the same seeded
        Supabase project as the web portal. Frames are shown in device proportions; tap any screen to open the
        lightbox and browse with the arrow keys.
      </Lead>

      <Callout type="note" title="Role-aware tabs">
        <p>
          Owners, finance admins and project managers land on <strong>Home · Claims · Approvals · Ledger · More</strong>.
          Field staff see <strong>Home · Claims · Shifts · More</strong>. Screens such as Reports, Audit and New
          Journal are reached from More or actions and still enforce the same permissions as the web portal.
        </p>
      </Callout>

      <H2 id="auth">Auth, workspace &amp; navigation</H2>
      <ScreenshotGallery variant="mobile" items={MOBILE_AUTH} />

      <H2 id="dashboard">Dashboard</H2>
      <ScreenshotGallery variant="mobile" items={MOBILE_DASH} />

      <H2 id="claims">Claims &amp; approvals</H2>
      <ScreenshotGallery variant="mobile" items={MOBILE_CLAIMS} />

      <H2 id="ledger">Ledger, accounts &amp; reports</H2>
      <ScreenshotGallery variant="mobile" items={MOBILE_LEDGER} />

      <H2 id="field">Projects, workforce &amp; governance</H2>
      <ScreenshotGallery variant="mobile" items={MOBILE_FIELD} />

      <H2 id="stack-notes">Mobile implementation notes</H2>
      <Table
        columns={['Concern', 'Implementation']}
        rows={[
          ['Framework', 'Expo SDK 58 (~58.1.4), React Native 0.88.2, React 19.3, new architecture enabled'],
          ['Navigation', 'React Navigation 7 native-stack + bottom-tabs with a custom polished tab bar'],
          ['State & data', 'AppContext + React Query (20s staleTime), Supabase JS with AsyncStorage session persistence'],
          ['Device APIs', 'expo-image-picker (receipts), expo-location (GPS clock-in/out), expo-haptics, expo-linear-gradient'],
          ['UI system', 'Design tokens in src/theme.ts, Feather icons, react-native-svg charts, custom sheets and pickers'],
          ['Realtime', 'useRealtimeSync() channel nexledger-mobile-operational-sync on claims, shifts and journals'],
        ]}
      />
      <P>
        See the <InlineLink href="/docs/mobile-app">Mobile Application</InlineLink> guide for the navigation tree,
        screen map and code excerpts, or the <InlineLink href="/docs/screens/web">Web Screens Gallery</InlineLink> for
        the portal.
      </P>

      <ContinueReading
        links={[
          { href: '/docs/mobile-app', title: 'Mobile Application', description: 'Navigation, state, device APIs and screen map.', icon: Smartphone },
          { href: '/docs/screens/web', title: 'Web Screens Gallery', description: 'All twelve screens of the Next.js portal.', icon: Monitor },
          { href: '/docs/flows/workforce', title: 'Workforce & GPS Flow', description: 'How shifts and GPS clock-in work across apps.', icon: MapPin },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'Submit on mobile, approve and post to the ledger.', icon: ReceiptText },
        ]}
      />
    </>
  );
}

/* ================================= Roadmap =============================== */

export function RoadmapPage() {
  return (
    <>
      <Lead>
        NexLedger is a complete, working reference implementation of the core ERP and workforce loop. This page is an
        honest list of what is intentionally out of scope today, known limitations to address before production, and
        the capabilities that would come next.
      </Lead>

      <H2 id="in-scope">What is implemented today</H2>
      <FeatureGrid>
        <FeatureCard icon={KeyRound} title="Supabase Auth &amp; onboarding" tone="teal">
          Email/password sign in and sign up, automatic profile creation, session persistence, zero-membership
          onboarding and entity creation with default COA.
        </FeatureCard>
        <FeatureCard icon={Layers} title="Multi-entity &amp; RBAC" tone="emerald">
          Four roles with a 12-permission matrix mirrored in Postgres RLS; membership-scoped access to every table and
          storage folder.
        </FeatureCard>
        <FeatureCard icon={Landmark} title="Double-entry ledger" tone="sky">
          Atomic journal posting RPC, automatic claim-to-journal trigger, multi-currency base conversion, trial
          balance, P&amp;L, Balance Sheet and UAE 5% VAT summary.
        </FeatureCard>
        <FeatureCard icon={ReceiptText} title="Expense claims &amp; receipts" tone="amber">
          Receipt capture on mobile, private storage with signed URLs, review, reject, approve, mark paid and audit
          history.
        </FeatureCard>
        <FeatureCard icon={Workflow} title="Projects &amp; workforce" tone="violet">
          Project budgets and locations, shift scheduling, GPS clock-in/out, reported sales and field notes.
        </FeatureCard>
        <FeatureCard icon={Zap} title="Realtime sync" tone="rose">
          Browser and phone stay in lockstep via Realtime invalidation on claims, shifts and journal entries.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="limitations">Known limitations</H2>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['Area', 'Current behaviour', 'Before production']}
        rows={[
          [
            'Seed data',
            <>Seed inserts demo users with a known password and claims whose receipt files are not uploaded</>,
            'Never run seed.sql on production; create real users via Supabase Auth and replace receipt paths with real uploads',
          ],
          [
            'Entity profile editing',
            'Entity details are set at creation; there is no update UI for name, TRN or VAT rate',
            'Add an owner-only update policy and settings form for entity profile fields',
          ],
          [
            'Payments &amp; bank reconciliation',
            'Approving a claim credits Staff Reimbursements Payable; marking paid changes claim status only. There is no bank payment journal or reconciliation UI',
            'Add bank payment posting (Dr Payable / Cr Bank), payment references and reconciliation reports',
          ],
          [
            'Invoicing &amp; AR',
            'Accounts Receivable and Revenue accounts exist, and manual journals can record invoices, but there is no invoice builder or customer ledger',
            'Invoice entity, numbering, PDF generation and ageing report',
          ],
          [
            'Inventory / fixed assets',
            'Not modelled',
            'Separate roadmap; the ledger can currently record purchases manually',
          ],
          [
            'Journal lifecycle',
            'Schema supports draft / void, but the UI only posts live entries and offers no edit or reversal action',
            'Draft editing, voiding by reversing entry, period lock dates',
          ],
          [
            'Reporting',
            'Four core reports; no cash-flow statement, budget-vs-actual view, or consolidated multi-entity reporting',
            'Add cash-flow, project profitability and consolidated reports across entities',
          ],
          [
            'Exports',
            'CSV download on web only; mobile is read/review-first',
            'Server-side PDF/Excel exports and XLSX templates for VAT filing',
          ],
          [
            'Offline',
            'Mobile requires connectivity; there is no offline write queue',
            'Offline mutation queue with conflict handling',
          ],
          [
            'Push notifications',
            'No push notifications for approvals or shift reminders yet',
            'Expo push tokens and notification triggers on claim submission / approval',
          ],
          [
            'Role checks in RPCs vs UI',
            'UI gating uses can(role, permission); RLS and RPCs are authoritative',
            'Keep the matrix in @nexledger/shared and SQL in sync with tests when adding permissions',
          ],
        ]}
      />

      <H2 id="security-checklist">Production readiness checklist</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Apply migrations as written</strong> and audit every policy in{' '}
            <InlineLink href="/docs/security">Security &amp; RLS</InlineLink> against your organisation&apos;s
            requirements — in particular, any signed-in user can create an entity by design.
          </>,
          <>
            <strong className="text-slate-800">Rotate / manage keys</strong> with Supabase publishable and secret keys;
            only the publishable key belongs in client env files. Never expose the service role key to browser or
            mobile bundles.
          </>,
          <>
            <strong className="text-slate-800">Review storage and RLS</strong> after any schema change: RLS is enabled
            per table explicitly, so new tables need their own policies.
          </>,
          <>
            <strong className="text-slate-800">Configure email confirmation</strong> and SMTP in Supabase Auth for
            production, and decide whether sign-ups are open or invite-only.
          </>,
          <>
            <strong className="text-slate-800">Backups &amp; monitoring</strong> — enable Supabase backups, logging and
            alerts; monitor Realtime connection limits for large teams.
          </>,
          <>
            <strong className="text-slate-800">Add automated tests</strong> around accounting rules and RLS policies
            (pgTAP / integration tests) before changing ledger logic.
          </>,
        ]}
      />

      <H2 id="next">Candidate next capabilities</H2>
      <Table
        columns={['Capability', 'Why it matters', 'Notes on approach']}
        rows={[
          ['Invoicing &amp; receivables', 'Most projects bill clients from the platform', 'Use accounts 1020 AR and 4010 Revenue; add invoice tables and a print/PDF view'],
          ['Payments &amp; reconciliation', 'Close the loop from approved claim to bank payment', 'Post Dr Staff Payable / Cr Bank when marking paid, with payment reference'],
          ['Period close &amp; locks', 'Prevent edits to reported months', 'Add locked_until date on entities and enforce in RPCs'],
          ['Push notifications', 'Managers act on claims faster; staff get shift reminders', 'Expo Notifications + database webhook or edge function'],
          ['Offline-first mobile', 'Field staff work in low-connectivity venues', 'Queue mutations in AsyncStorage and flush with React Query persist'],
          ['Consolidated multi-entity reporting', 'Owners of multiple entities need group figures', 'Aggregate views over entities sharing an owner, converted to a group currency'],
          ['Budgets &amp; project P&L', 'Track campaign profitability against budget', 'Compare approved + paid claims to project budget and revenue by project'],
          ['Attachments beyond receipts', 'Contracts, quotes and approvals documents', 'Additional private buckets with matching folder-policy pattern'],
        ]}
      />

      <Callout type="tip" title="Contributing safely">
        <p>
          Keep shared domain rules in <Code>@nexledger/shared</Code>, mirror financial invariants in Postgres, and add a
          page to <Code>apps/storybook/src/content/nav.ts</Code> plus content when you ship a feature. Run{' '}
          <Code>npm run typecheck</Code> and <Code>npm run build</Code> for both apps before opening a PR.
        </p>
      </Callout>

      <ContinueReading
        links={[
          { href: '/docs/getting-started', title: 'Quickstart', description: 'Run the stack locally and sign in with demo accounts.', icon: Rocket },
          { href: '/docs/security', title: 'Security & RLS', description: 'Review policies and caveats before deploying.', icon: ShieldCheck },
          { href: '/docs/architecture', title: 'System Architecture', description: 'Understand the layers you will extend.', icon: Layers },
          { href: '/docs/project-structure', title: 'Project Structure', description: 'Where new code and migrations belong.', icon: Package },
        ]}
      />
    </>
  );
}
