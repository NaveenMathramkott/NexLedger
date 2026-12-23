import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Ban,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Clock,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  Layers,
  LogIn,
  MapPin,
  Monitor,
  Navigation,
  Package,
  PieChart,
  ReceiptText,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Timer,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { ScreenshotGallery } from '@/components/docs/gallery';
import {
  ExpensePipeline,
  OnboardingDiagram,
  RealtimeDiagram,
} from '@/components/docs/diagrams';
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

/* ========================= Expense-to-Ledger Flow ======================== */

const CLAIM_STATES = [
  { label: 'Draft', tone: 'border-slate-200 bg-slate-50 text-slate-600', who: 'Staff · mobile / web', desc: 'Optional starting state from the shared enum; the UI submits straight to submitted.' },
  { label: 'Submitted', tone: 'border-sky-200 bg-sky-50 text-sky-700', who: 'Staff', desc: 'Receipt uploaded to private Storage; claim visible to reviewers in the entity.' },
  { label: 'Approved', tone: 'border-emerald-200 bg-emerald-50 text-emerald-700', who: 'Manager / Finance', desc: 'BEFORE UPDATE trigger posts the balanced journal and sets journal_entry_id.' },
  { label: 'Rejected', tone: 'border-rose-200 bg-rose-50 text-rose-700', who: 'Manager / Finance', desc: 'Terminal; rejection_reason is required and shown to the submitter.' },
  { label: 'Paid', tone: 'border-violet-200 bg-violet-50 text-violet-700', who: 'Owner / Finance Admin', desc: 'Reimbursement settled. Does not create a second journal — the payable was credited at approval.' },
];

export function ExpenseToLedgerFlowPage() {
  return (
    <>
      <Lead>
        The signature workflow of NexLedger: a field worker photographs a receipt on mobile, a manager approves it
        from the web portal or their phone, and PostgreSQL posts a balanced double-entry journal automatically —
        then Trial Balance, P&amp;L and the VAT summary reflect it immediately. This page traces every step across the
        two apps and the database.
      </Lead>

      <H2 id="pipeline">At a glance</H2>
      <ExpensePipeline />

      <H2 id="actors">Actors and permissions</H2>
      <Table
        columns={['Action', 'Who', 'Permission / RLS rule']}
        rows={[
          ['Submit claim + receipt', 'Any entity member (typically field_staff)', 'Insert RLS: is_entity_member AND submitted_by = auth.uid() AND status IN (draft, submitted)'],
          ['Review / approve / reject', 'Owner, Finance Admin, Project Manager', 'review_claims; claim UPDATE RLS allows those three roles in the entity'],
          ['Post journal (automatic)', 'Postgres trigger', 'SECURITY DEFINER; caller only needs the claim UPDATE to succeed'],
          ['Mark claim paid', 'Owner, Finance Admin', 'mark_claims_paid; button hidden for PM and staff'],
          ['View ledger & reports', 'Owner, Finance Admin, Project Manager', 'view_ledger / view_reports; field staff cannot read journal or report rows'],
        ]}
      />

      <H2 id="steps">Step by step</H2>
      <Steps>
        <Step title="Staff fills in the claim" meta="mobile · ClaimFormScreen">
          <p>
            From the Claims tab or the Home quick action, the staff member opens the claim form. They pick an
            expense account (defaulting to their usual category), optional project, enter title, merchant, expense
            date, currency, FX rate, gross amount and VAT. The form uses <Code>claimSchema</Code> from{' '}
            <Code>@nexledger/shared</Code>; VAT defaults to the entity&apos;s 5% rate and can be edited.
          </p>
          <List
            items={[
              <>
                <strong className="text-slate-800">Currency &amp; rate</strong> — selecting a non-base currency
                auto-fills an indicative rate via <Code>indicativeRate(from, base)</Code>; the user may override it.
              </>,
              <>
                <strong className="text-slate-800">Amounts</strong> — gross is what the staff paid (VAT inclusive);{' '}
                <Code>net_amount</Code> is a generated column (<Code>gross − vat</Code>).
              </>,
              <>
                <strong className="text-slate-800">Receipt</strong> — the attachment control launches the camera or the
                photo library through <Code>expo-image-picker</Code>.
              </>,
            ]}
          />
        </Step>

        <Step title="Receipt is uploaded to the private bucket" meta="Storage">
          <p>
            The image is read into an ArrayBuffer and uploaded to the <Code>receipts</Code> bucket at the path{' '}
            <Code>{'{entity_id}/{user_id}/{timestamp}-{filename}'}</Code>. The storage INSERT policy checks that the
            first folder is an entity the caller belongs to and the second folder is the caller&apos;s own uid. Only
            the object path is stored on the claim — never a public URL.
          </p>
          <CodeBlock
            language="ts"
            filename="apps/mobile/src/lib/api.ts (submitClaim excerpt)"
            code={`const fileName = sanitizeFilename(receipt.fileName || \`receipt-\${Date.now()}.jpg\`);
const path = \`\${entityId}/\${userId}/\${Date.now()}-\${fileName}\`;
const buffer = await (await fetch(receipt.uri)).arrayBuffer();
const { error } = await sb.storage
  .from('receipts')
  .upload(path, buffer, { upsert: false, contentType: receipt.mimeType || 'image/jpeg' });
if (error) throw new Error(\`Receipt upload failed: \${error.message}\`);
receiptPath = path;`}
          />
        </Step>

        <Step title="Claim row is inserted as submitted" meta="expense_claims · INSERT">
          <p>
            The app inserts into <Code>expense_claims</Code> with <Code>status: &apos;submitted&apos;</Code>. RLS
            requires membership, <Code>submitted_by = auth.uid()</Code> and a status of <Code>draft</Code> or{' '}
            <Code>submitted</Code>, so nobody can self-approve. An audit trigger records the INSERT snapshot.
          </p>
          <CodeBlock
            language="sql"
            filename="INSERT policy + audit trigger"
            code={`CREATE POLICY "Members can submit expense claims" ON public.expense_claims
FOR INSERT WITH CHECK (
    public.is_entity_member(entity_id)
    AND submitted_by = auth.uid()
    AND status IN ('draft', 'submitted')
);

CREATE TRIGGER trg_audit_expense_claims
AFTER INSERT OR UPDATE ON public.expense_claims
FOR EACH ROW EXECUTE FUNCTION log_audit_event();`}
          />
        </Step>

        <Step title="Approval queue updates in real time" meta="Realtime">
          <p>
            <Code>expense_claims</Code> is in the <Code>supabase_realtime</Code> publication. Web and mobile clients
            subscribed via <Code>useRealtimeSync()</Code> receive a change event, call{' '}
            <Code>invalidateQueries()</Code>, and the Approvals tab, dashboard pending count and sidebar badge refetch
            within a moment. Pull-to-refresh is also available on mobile.
          </p>
        </Step>

        <Step title="Manager reviews the claim" meta="web Approvals / mobile Approvals tab">
          <p>
            Reviewers see the pending queue and a detail view with the receipt preview (minted with a 10-minute
            signed URL), claim metadata, FX conversion and a live journal preview. The preview is built by{' '}
            <Code>buildClaimJournalLines(claim, accounts)</Code> in the shared package and shows exactly the entry
            that will be posted on approval.
          </p>
          <ScreenshotGallery
            items={[
              {
                src: '/assets/webScreens/approvalScreen.png',
                alt: 'NexLedger web approval command center with pending claims and review actions',
                title: 'Web · Approval Command Center',
                caption: 'Pending queue with receipt preview, journal preview, approve, reject-with-reason and mark-paid actions.',
              },
              {
                src: '/assets/webScreens/expenseClaimScreen.png',
                alt: 'NexLedger web expense claims list with filters and submit dialog',
                title: 'Web · Expense Claims',
                caption: 'All claims with filters, CSV export and a submit-claim dialog that mirrors the mobile form.',
              },
            ]}
          />
        </Step>

        <Step title="Approval triggers automatic journal posting" meta="BEFORE UPDATE trigger">
          <p>
            Approving sets <Code>status = &apos;approved&apos;</Code>, <Code>reviewed_by</Code> and{' '}
            <Code>reviewed_at</Code>. The <Code>auto_post_approved_expense()</Code> trigger fires because the row
            transitioned into <Code>approved</Code> with no <Code>journal_entry_id</Code>. It posts the journal and
            assigns <Code>NEW.journal_entry_id</Code> in the same statement.
          </p>
          <Table
            minWidthClass="min-w-[700px]"
            columns={['Line', 'Account (system tag)', 'Debit (txn)', 'Credit (txn)', 'When']}
            rows={[
              ['1', <>Expense account chosen on the claim</>, 'gross − vat (net)', '—', 'Always'],
              ['2', <>1050 · Input VAT Recoverable <Code>INPUT_VAT</Code></>, 'vat_amount', '—', 'Only when vat_amount > 0'],
              ['3', <>2010 · Staff Reimbursements Payable <Code>STAFF_PAYABLE</Code></>, '—', 'gross_amount', 'Always (credit is gross)'],
            ]}
          />
          <CodeBlock
            language="sql"
            filename="packages/database/supabase/migrations/rpc_triggers.sql (excerpt)"
            code={`IF NEW.status = 'approved'
   AND OLD.status <> 'approved'
   AND NEW.journal_entry_id IS NULL THEN
    -- resolve INPUT_VAT and STAFF_PAYABLE accounts for the entity
    v_gross_base := ROUND(NEW.gross_amount * NEW.exchange_rate, 2);
    v_vat_base   := ROUND(NEW.vat_amount * NEW.exchange_rate, 2);
    v_net_base   := v_gross_base - v_vat_base;

    INSERT INTO public.journal_entries (
        entity_id, entry_number, entry_date, description,
        reference_type, reference_id, currency, exchange_rate, status, created_by
    ) VALUES (
        NEW.entity_id,
        'EXP-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0'),
        CURRENT_DATE, 'Expense claim: ' || NEW.title,
        'EXPENSE_CLAIM', NEW.id, NEW.currency, NEW.exchange_rate, 'posted', auth.uid()
    ) RETURNING id INTO v_entry_id;

    -- Dr expense (net), Dr Input VAT (if any), Cr Staff Reimbursements Payable (gross)
    INSERT INTO public.journal_lines (...) VALUES
        (v_entry_id, NEW.entity_id, NEW.expense_account_id, NEW.title,
         v_net_base, 0, v_net_base, 0, 0),
        -- VAT line when v_vat_base > 0 ...
        (v_entry_id, NEW.entity_id, v_staff_payable_id, 'Payable to staff for ' || NEW.title,
         0, v_gross_base, 0, v_gross_base, 0);

    NEW.journal_entry_id := v_entry_id;
    NEW.reviewed_at := COALESCE(NEW.reviewed_at, NOW());
END IF;
RETURN NEW;`}
          />
        </Step>

        <Step title="Ledger, reports and audit reflect the entry" meta="views + audit_logs">
          <p>
            The journal header has <Code>reference_type = &apos;EXPENSE_CLAIM&apos;</Code> and{' '}
            <Code>reference_id = claim.id</Code>. It appears immediately in the General Ledger and its lines feed
            the four reporting views. The audit trigger records the claim UPDATE and the journal INSERT.
          </p>
          <ScreenshotGallery
            items={[
              {
                src: '/assets/webScreens/generalLedgerScreen.png',
                alt: 'NexLedger web general ledger showing the auto-posted expense claim journal',
                title: 'Web · General Ledger',
                caption: 'The EXPENSE_CLAIM entry with balanced lines, FX metadata and source reference.',
              },
              {
                src: '/assets/webScreens/auditTrailScreen.png',
                alt: 'NexLedger web audit trail showing claim and journal snapshots',
                title: 'Web · Audit Trail',
                caption: 'Append-only change history with before/after snapshots for the claim and journal.',
              },
            ]}
          />
        </Step>

        <Step title="Finance marks the claim paid" meta="Owner / Finance Admin">
          <p>
            Once the staff member is reimbursed, an owner or finance admin marks the claim <Code>paid</Code>. The
            journal was already posted at approval, so this is a status-only update (visible in audit history); the
            credit sitting in Staff Reimbursements Payable is cleared when the bank payment is recorded manually in
            the ledger. The Approvals page also forbids paying a claim that is not yet approved.
          </p>
        </Step>
      </Steps>

      <H2 id="states">Claim state machine</H2>
      <div className="my-6 grid gap-2.5 sm:grid-cols-5">
        {CLAIM_STATES.map((state) => (
          <div key={state.label} className={`rounded-xl border p-3 ${state.tone}`}>
            <p className="text-[13px] font-semibold">{state.label}</p>
            <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wide opacity-70">{state.who}</p>
            <p className="mt-1.5 text-[11.5px] leading-[1.5] opacity-90">{state.desc}</p>
          </div>
        ))}
      </div>
      <P>
        Rejecting a submitted claim stores <Code>rejection_reason</Code> and moves it to <Code>rejected</Code>; the
        submitter sees the reason in their claim detail. Only <Code>submitted</Code> claims can be approved or
        rejected, and only <Code>approved</Code> claims can be marked <Code>paid</Code>. No transition deletes rows
        or journals.
      </P>

      <H2 id="journal-example">Worked example</H2>
      <P>
        A field promoter in Pulse Event Activations (AED base) submits a taxi receipt in USD: gross{' '}
        <strong className="text-slate-800">USD 30.00</strong>, VAT <strong className="text-slate-800">USD 1.50</strong>,
        exchange rate <strong className="text-slate-800">3.6725</strong>. On approval, the trigger computes:
      </P>
      <Table
        columns={['Line', 'Account', 'Debit (USD)', 'Credit (USD)', 'Debit (AED base)', 'Credit (AED base)']}
        rows={[
          ['1', '5020 · Travel, Fuel & Transport Expense', '28.50', '—', '104.67', '—'],
          ['2', '1050 · Input VAT Recoverable', '1.50', '—', '5.51', '—'],
          ['3', '2010 · Staff Reimbursements Payable', '—', '30.00', '—', '110.18'],
          [
            <strong key="t" className="text-slate-900">Totals</strong>,
            '',
            <strong key="a" className="text-slate-900">30.00</strong>,
            <strong key="b" className="text-slate-900">30.00</strong>,
            <strong key="c" className="text-slate-900">110.18</strong>,
            <strong key="d" className="text-slate-900">110.18</strong>,
          ],
        ]}
      />
      <Callout type="note" title="Rounding is per line">
        <p>
          Each line&apos;s base amount is <Code>ROUND(amount × rate, 2)</Code>, then totals are compared in numeric
          (14,2). Because line 1 + line 2 base equals line 3 base only when the rounded parts sum exactly, the trigger
          derives the payable base as gross_base and the expense base as gross_base − vat_base so the entry always
          balances to the cent.
        </p>
      </Callout>

      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/newExpenseClaimScreen.png',
            alt: 'NexLedger mobile new expense claim form with receipt, VAT and currency fields',
            title: 'Mobile · New expense claim',
            caption: 'Receipt capture, account/project pickers, VAT and FX fields validated with the shared schema.',
          },
          {
            src: '/assets/mobileScreens/approvalScreen.png',
            alt: 'NexLedger mobile approvals inbox with pending claims',
            title: 'Mobile · Approvals',
            caption: 'Pending / reviewed / all tabs with inline approve, reject and mark-paid actions.',
          },
          {
            src: '/assets/mobileScreens/generalLedgerApprovalExpenseClaimShutter.png',
            alt: 'NexLedger mobile expense claim detail sheet showing ledger effect',
            title: 'Mobile · Claim detail sheet',
            caption: 'Receipt preview, timeline, ledger effect and review actions in a bottom sheet.',
          },
          {
            src: '/assets/mobileScreens/generalLedgerScreen.png',
            alt: 'NexLedger mobile general ledger showing posted journals',
            title: 'Mobile · General Ledger',
            caption: 'The auto-posted EXPENSE_CLAIM journal with expandable debit/credit lines.',
          },
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'The full auto_post_approved_expense function and guard rails.', icon: Zap },
          { href: '/docs/accounting-engine', title: 'Accounting Engine', description: 'Double-entry rules and the shared journal preview.', icon: Landmark },
          { href: '/docs/security', title: 'Security & RLS', description: 'Why staff cannot approve their own claim.', icon: ShieldCheck },
          { href: '/docs/web-app', title: 'Web Application', description: 'Where reviewers process claims and export data.', icon: Monitor },
        ]}
      />
    </>
  );
}

/* ============================ Auth & Onboarding ========================== */

export function OnboardingFlowPage() {
  return (
    <>
      <Lead>
        NexLedger has no separate sign-up funnel or invite step. One Supabase Auth account works across every entity
        it belongs to, and a brand-new account onboards itself by creating its first entity — which arrives with a
        full UAE chart of accounts in a single database call.
      </Lead>

      <H2 id="flow-diagram">Onboarding path</H2>
      <OnboardingDiagram />

      <H2 id="signin">Sign in</H2>
      <Steps>
        <Step title="Open the app" meta="web /login · mobile LoginScreen">
          <p>
            Unauthenticated web visitors hitting <Code>/dashboard</Code> are routed to <Code>/login</Code>; mobile
            shows <Code>LoginScreen</Code> when <Code>AppContext</Code> has no session. Both screens first check{' '}
            <Code>hasSupabaseEnv</Code>: if the URL or key is missing they show a <strong>Supabase not
            configured</strong> banner / message and disable submission.
          </p>
          <ScreenshotGallery
            items={[
              {
                src: '/assets/webScreens/loginScreen.png',
                alt: 'NexLedger web login page with sign in form and show/hide password control',
                title: 'Web · Sign in / Create account',
                caption: 'Split hero with product highlights, Supabase connection badge and password visibility toggles.',
              },
            ]}
          />
        </Step>
        <Step title="Submit credentials" meta="supabase.auth.signInWithPassword">
          <p>
            The form validates with <Code>loginSchema</Code> (email + password min 6). Both passwords have an
            eye/eye-off toggle button inside the field (<Code>type=&quot;button&quot;</Code>,{' '}
            <Code>aria-pressed</Code>) so users can verify what they typed. On success Supabase issues a session;
            the web client persists it via <Code>@supabase/ssr</Code> and mobile via AsyncStorage.
          </p>
        </Step>
        <Step title="Auth context loads" meta="getAuthContext()">
          <p>
            The provider fetches the user&apos;s <Code>profiles</Code> row, then active <Code>entity_members</Code>{' '}
            joined to <Code>entities</Code>. Each membership carries the entity, the role in that entity and the
            membership id. If no session exists, the context is <Code>null</Code>.
          </p>
          <CodeBlock
            language="ts"
            filename="AuthContext shape"
            code={`interface AuthContext {
  profile: Profile;                   // id, full_name, email, phone, avatar_url
  memberships: Array<{
    entity: Entity;                   // name, base_currency, default_vat_rate, trn_number
    role: EntityRole;                 // owner | finance_admin | project_manager | field_staff
    member_id: string;                // entity_members.id
  }>;
}`}
          />
        </Step>
        <Step title="Active entity resolution" meta="localStorage / AsyncStorage">
          <p>
            Web remembers the last selected entity per user under <Code>nexledger.activeEntity.&lt;userId&gt;</Code>;
            mobile uses the equivalent AsyncStorage key. If the remembered entity is still in the membership list it
            is activated; otherwise the first membership is used. Every entity-scoped query is keyed by{' '}
            <Code>[key, activeEntityId]</Code>, so choosing another entity triggers a clean refetch.
          </p>
        </Step>
      </Steps>

      <H2 id="signup">Create account</H2>
      <Steps>
        <Step title="Mode switch" meta="web login page · mobile LoginScreen">
          <p>
            On web, the auth card switches between <strong>Sign in</strong> and <strong>Create account</strong> with
            a local <Code>mode</Code> state; the sign-up view adds a full-name field and uses{' '}
            <Code>signUpSchema</Code> (name min 2, password min 8). Mobile exposes the same two modes with a
            segmented control.
          </p>
        </Step>
        <Step title="supabase.auth.signUp with metadata" meta="options.data.full_name">
          <p>
            The full name is passed in user metadata. A database trigger on <Code>auth.users</Code> immediately
            inserts the matching <Code>profiles</Code> row — no client-side profile write is needed.
          </p>
          <CodeBlock
            language="sql"
            filename="handle_new_user trigger"
            code={`CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
        NEW.email
    );
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`}
          />
        </Step>
        <Step title="Handle email confirmation" meta="no session returned">
          <p>
            If the Supabase project requires email confirmation, <Code>signUp</Code> returns no session. Both apps
            detect this and display a clear message to check the inbox and confirm the address before signing in.
            When confirmation is disabled, the user is signed in immediately and lands in the zero-membership path
            below.
          </p>
        </Step>
      </Steps>

      <H2 id="zero-memberships">Zero-membership onboarding</H2>
      <P>
        A freshly confirmed account has a profile but no <Code>entity_members</Code> rows. Rather than showing an
        empty dashboard, both apps route to onboarding:
      </P>
      <List
        items={[
          <>
            <strong className="text-slate-800">Web</strong> — the <Code>(app)/layout.tsx</Code> gate checks{' '}
            <Code>memberships.length === 0</Code> and renders a welcome panel with the <strong>Create my first
            entity</strong> dialog (<Code>CreateEntityDialog</Code>) and a sign-out option.
          </>,
          <>
            <strong className="text-slate-800">Mobile</strong> — <Code>App.tsx</Code> renders a single-screen
            onboarding stack whose <Code>CreateEntityScreen</Code> receives <Code>onboarding: true</Code> and offers
            a sign-out / switch-account escape hatch.
          </>,
        ]}
      />

      <H3 id="create-entity">Create the first entity in one call</H3>
      <P>
        Both apps call the <Code>create_entity_with_default_coa</Code> RPC with name, base currency (default AED),
        optional legal name, TRN and country, and the default VAT rate (5%). Inside one transaction PostgreSQL
        inserts the entity, adds the caller as <Code>owner</Code> in <Code>entity_members</Code>, and seeds the
        eleven default accounts.
      </P>
      <CodeBlock
        language="ts"
        filename="creating an entity"
        code={`await api.createEntity({
  name: 'Pulse Event Activations',
  legal_name: 'Pulse Event Activations LLC',
  base_currency: 'AED',
  trn_number: '100123456789012',
  country_code: 'AE',
  default_vat_rate: 5,
});

// implementation: const { data, error } = await supabase.rpc('create_entity_with_default_coa', { ... });
// returns the new entity UUID; auth context is then refreshed and the new entity activated.`}
      />
      <Table
        columns={['Default account code', 'Name', 'Type', 'Tag']}
        rows={[
          ['1010', 'Main Operating Bank Account', 'asset', <Code key="c">CASH</Code>],
          ['1020', 'Accounts Receivable', 'asset', <Code key="c">AR</Code>],
          ['1050', 'Input VAT Recoverable (5%)', 'asset', <Code key="c">INPUT_VAT</Code>],
          ['2010', 'Staff Reimbursements Payable', 'liability', <Code key="c">STAFF_PAYABLE</Code>],
          ['2020', 'Accounts Payable', 'liability', <Code key="c">AP</Code>],
          ['2050', 'Output VAT Payable (5%)', 'liability', <Code key="c">OUTPUT_VAT</Code>],
          ['3010', 'Owner Equity / Retained Earnings', 'equity', <Code key="c">EQUITY</Code>],
          ['4010', 'Client Campaign & Project Revenue', 'revenue', <Code key="c">REVENUE</Code>],
          ['5010', 'Field Staff Wages & Promoter Fees', 'expense', <Code key="c">WAGES_EXPENSE</Code>],
          ['5020', 'Travel, Fuel & Transport Expense', 'expense', <Code key="c">TRAVEL_EXPENSE</Code>],
          ['5030', 'Event Supplies & Activation Materials', 'expense', <Code key="c">SUPPLIES_EXPENSE</Code>],
        ]}
      />
      <Callout type="tip" title="No empty-account-setup step">
        <p>
          Because the default COA includes <Code>INPUT_VAT</Code> and <Code>STAFF_PAYABLE</Code>, the new entity can
          immediately accept claims, auto-post approved expenses and report VAT — with no manual account setup.
        </p>
      </Callout>

      <H2 id="entity-switching">Entity switching and multi-entity membership</H2>
      <P>
        A user can belong to many entities, with a different role in each. Omar in the seed data is a Project Manager
        in Pulse Event Activations and a Finance Admin in NexLedger Consulting, so his buttons, tabs and page guards
        differ the moment he switches.
      </P>
      <FeatureGrid>
        <FeatureCard icon={Monitor} title="Web entity switcher" tone="teal">
          The top-bar entity switcher lists every membership with its role badge. Selecting one updates{' '}
          <Code>activeEntityId</Code>, persists the choice, and calls <Code>invalidateQueries()</Code> so all hooks
          refetch in the new entity scope.
        </FeatureCard>
        <FeatureCard icon={Smartphone} title="Mobile entity sheet" tone="emerald">
          <Code>TopBar</Code> opens a bottom sheet listing entities with role badges. The same selection logic runs
          and the root navigator&apos;s role-aware tabs re-render for the new role.
        </FeatureCard>
      </FeatureGrid>
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/loginScreen.png',
            alt: 'NexLedger mobile login and sign up screen',
            title: 'Mobile · Login / Sign up',
            caption: 'Mode switch, password visibility toggle and Supabase configuration feedback.',
          },
          {
            src: '/assets/mobileScreens/switchEntityScreen.png',
            alt: 'NexLedger mobile entity switcher bottom sheet',
            title: 'Mobile · Switch entity',
            caption: 'Bottom-sheet workspace switcher showing each entity and the user’s role in it.',
          },
        ]}
      />

      <H2 id="team">Growing the team</H2>
      <P>
        New members join an entity when an owner or finance admin adds them from Settings → Team (web) or the Team
        &amp; Permissions screen (mobile). The member is matched by the profile email that already exists for their
        Supabase account, and given one of the four roles. Role changes take effect on the member&apos;s next auth
        refresh and are enforced immediately by RLS.
      </P>
      <Table
        columns={['Role', 'Can do']}
        rows={[
          ['Owner', 'Everything, including entity settings and team management'],
          ['Finance Admin', 'Post journals, manage accounts, approve & pay claims, manage team / projects / shifts, view audit'],
          ['Project Manager', 'Approve claims, manage projects & shifts, view ledger and reports'],
          ['Field Staff', 'Submit claims, view own claims and personal shifts, view dashboard'],
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'Read create_entity_with_default_coa in full.', icon: Zap },
          { href: '/docs/security', title: 'Security & RLS', description: 'The policies that gate each role.', icon: ShieldCheck },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'What happens when a new team starts submitting claims.', icon: ReceiptText },
          { href: '/docs/database', title: 'Database Schema', description: 'profiles, entities and entity_members columns.', icon: Database },
        ]}
      />
    </>
  );
}

/* ============================ Workforce & GPS ============================ */

export function WorkforceFlowPage() {
  return (
    <>
      <Lead>
        NexLedger connects projects, people and attendance: managers schedule shifts against campaign projects,
        field staff clock in and out from the mobile app with GPS coordinates captured automatically, and reported
        sales and field notes roll back up to the project and entity dashboards.
      </Lead>

      <H2 id="model">The model</H2>
      <Table
        columns={['Table', 'Key fields', 'Purpose']}
        rows={[
          ['projects', 'name, client_name, location_name, latitude, longitude, budget_amount, is_active', 'Campaign / engagement the team works on; optional map pin and budget'],
          ['workforce_shifts', 'project_id, staff_id, shift_date, start_time, end_time, status', 'A scheduled block of work for one staff member on one project'],
          ['workforce_shifts', 'clock_in_at / _lat / _lng, clock_out_at / _out_lat / _out_lng', 'GPS-verified attendance stamped on transition'],
          ['workforce_shifts', 'sales_reported, field_notes', 'Field reporting captured when the shift is completed'],
        ]}
      />

      <H2 id="project-setup">1 · Set up the project</H2>
      <P>
        On web, <strong>Projects &amp; Campaigns</strong> lists every project with budget utilisation, approved and
        pending spend, team avatars and shift counts. Users with <Code>manage_projects</Code> (owner, finance admin,
        project manager) open <strong>New project</strong>; the form validates with <Code>projectSchema</Code> and
        optionally records a location name and latitude/longitude. Mobile mirrors this on the Projects screen with{' '}
        <Code>NewProjectScreen</Code>.
      </P>

      <H2 id="scheduling">2 · Schedule shifts</H2>
      <P>
        On web, <strong>Workforce &amp; Shifts</strong> shows the schedule grouped by status (checked in first) with
        coverage stats. Users with <Code>manage_shifts</Code> open the shift form: pick a project, a staff member,
        date, start and end time. The form enforces <Code>end_time &gt; start_time</Code> via <Code>shiftSchema</Code>{' '}
        and inserts a row with status <Code>scheduled</Code>. Mobile does the same from <Code>NewShiftScreen</Code>{' '}
        reachable from the Workforce screen.
      </P>
      <CodeBlock
        language="ts"
        filename="Shift creation (web + mobile share the schema)"
        code={`await api.createShift(entityId, {
  project_id: project.id,
  staff_id: staffMember.user_id,
  shift_date: '2026-11-14',
  start_time: '2026-11-14T08:00:00+04:00',
  end_time: '2026-11-14T16:00:00+04:00',
});
// inserted with status 'scheduled'; Realtime notifies connected clients to invalidate.`}
      />
      <ScreenshotGallery
        items={[
          {
            src: '/assets/webScreens/projectScreen.png',
            alt: 'NexLedger web projects and campaigns screen with budget utilisation',
            title: 'Web · Projects & Campaigns',
            caption: 'Budget utilisation bars, approved/pending spend, team avatars and shift counts.',
          },
          {
            src: '/assets/webScreens/shiftAssignScreen.png',
            alt: 'NexLedger web workforce and shift scheduling screen',
            title: 'Web · Workforce & Shifts',
            caption: 'Schedule with status/scope filters, clock in/out controls and the New shift dialog.',
          },
        ]}
      />

      <H2 id="clock-in">3 · Clock in with GPS</H2>
      <P>
        A scheduled shift can be clocked in by its assigned staff member or by a manager. The web Workforce page
        exposes <strong>Clock in</strong> / <strong>Clock out</strong> actions on eligible rows; mobile has a
        prominent primary action on the shift card and in the shift detail. On mobile the app captures the device
        position first:
      </P>
      <Steps>
        <Step title="Request location permission" meta="expo-location">
          <p>
            <Code>captureLocation()</Code> asks for foreground permission. If denied, it returns <Code>null</Code> and
            clock-in is still allowed — attendance is never blocked on GPS availability.
          </p>
        </Step>
        <Step title="Take a balanced-accuracy fix" meta="getCurrentPositionAsync">
          <p>
            It requests <Code>Accuracy.Balanced</Code>. If a fresh fix fails, it falls back to{' '}
            <Code>getLastKnownPositionAsync</Code> with a 5-minute max age, and returns <Code>null</Code> if that
            also fails.
          </p>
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
        </Step>
        <Step title="Update the shift row" meta="workforce_shifts · UPDATE">
          <p>
            The app calls <Code>api.updateShiftStatus(shiftId, &apos;checked_in&apos;, location)</Code>, which sets{' '}
            <Code>status</Code>, <Code>clock_in_at</Code>, <Code>clock_in_lat</Code> and{' '}
            <Code>clock_in_lng</Code>. The RLS UPDATE policy allows the assigned staff member to update their own
            shift, and managers / finance / owners to update any shift in the entity.
          </p>
        </Step>
      </Steps>
      <Callout type="note" title="Who can update a shift">
        <p>
          Staff see only their own shifts and can only update those. Managers, finance admins and owners see every
          shift in the active entity and may clock in/out, mark completed or cancel. UI buttons follow the same
          rule (<Code>canManage || isOwn</Code>), and RLS enforces it server-side.
        </p>
      </Callout>

      <H2 id="complete">4 · Complete the shift and report</H2>
      <P>
        When the shift ends, clocking out sets <Code>clock_out_at</Code> and the out coordinates and transitions the
        status to <Code>completed</Code>. The completion form also accepts <Code>sales_reported</Code> and{' '}
        <Code>field_notes</Code>, so field sales and qualitative notes are stored alongside attendance. Cancelling a
        shift sets status <Code>cancelled</Code> (managers only).
      </P>
      <Table
        columns={['From', 'To', 'Actor', 'Fields written']}
        rows={[
          [<Pill key="a" tone="slate">scheduled</Pill>, <Pill key="b" tone="sky">checked_in</Pill>, 'Assigned staff or manager', 'clock_in_at, clock_in_lat, clock_in_lng'],
          [<Pill key="a" tone="sky">checked_in</Pill>, <Pill key="b" tone="emerald">completed</Pill>, 'Assigned staff or manager', 'clock_out_at, clock_out_lat, clock_out_lng, sales_reported, field_notes'],
          [<Pill key="a" tone="slate">scheduled</Pill>, <Pill key="b" tone="rose">cancelled</Pill>, 'Manager only', 'status'],
        ]}
      />

      <H2 id="realtime">5 · Live visibility</H2>
      <RealtimeDiagram />
      <P>
        <Code>workforce_shifts</Code> is part of the Realtime publication, so a clock-in on the field phone updates
        the manager&apos;s Workforce table and dashboard coverage numbers without a refresh. Mobile lists also
        support pull-to-refresh.
      </P>
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/workforceAndShiftScreen.png',
            alt: 'NexLedger mobile workforce and shift list',
            title: 'Mobile · Workforce & shifts',
            caption: 'Status filters, GPS clock-in/out buttons and reported sales per shift.',
          },
          {
            src: '/assets/mobileScreens/scheduleShitScreen.png',
            alt: 'NexLedger mobile schedule shift form',
            title: 'Mobile · Schedule a shift',
            caption: 'Project, staff, date and time pickers validated with the shared shift schema.',
          },
          {
            src: '/assets/mobileScreens/projectCampaignScreen.png',
            alt: 'NexLedger mobile projects and campaigns list',
            title: 'Mobile · Projects',
            caption: 'Budget bars, spend summaries and a shortcut to schedule shifts.',
          },
          {
            src: '/assets/mobileScreens/expenseScreen.png',
            alt: 'NexLedger mobile field/claims list',
            title: 'Mobile · Field capture',
            caption: 'Claims and field expenses submitted alongside shift reporting.',
          },
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'Reimbursements submitted from the field during shifts.', icon: ReceiptText },
          { href: '/docs/mobile-app', title: 'Mobile Application', description: 'Device capabilities: camera, location, haptics.', icon: Smartphone },
          { href: '/docs/database', title: 'Database Schema', description: 'workforce_shifts and projects columns and indexes.', icon: Database },
          { href: '/docs/security', title: 'Security & RLS', description: 'Shift visibility and update policies.', icon: ShieldCheck },
        ]}
      />
    </>
  );
}

/* ============================= Reporting & VAT =========================== */

export function ReportingFlowPage() {
  return (
    <>
      <Lead>
        Every financial report in NexLedger is derived from posted journal lines. Nothing is stored as a total that
        can drift. As soon as a manual journal is posted or a claim is approved, the four reporting views and every
        dashboard chart recompute from the same ledger — in the entity&apos;s base currency.
      </Lead>

      <H2 id="data-path">From journal to report</H2>
      <div className="my-7 overflow-x-auto rounded-2xl border border-slate-200 bg-white bg-dots p-5">
        <div className="flex min-w-[760px] items-center gap-2">
          {[
            { icon: ClipboardList, title: 'Journal posted', sub: 'journal_entries + lines', tone: 'teal' },
            { icon: Database, title: 'SQL views', sub: 'posted entries only', tone: 'sky' },
            { icon: BarChart3, title: 'Report hooks', sub: 'useTrialBalance() · useProfitAndLoss()', tone: 'amber' },
            { icon: Monitor, title: 'Web + mobile', sub: 'tables, charts, CSV export', tone: 'emerald' },
          ].map((step, i) => (
            <div key={step.title} className="flex flex-1 items-center gap-2">
              <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3.5">
                <span
                  className={`flex size-8 items-center justify-center rounded-lg ${
                    step.tone === 'teal'
                      ? 'bg-teal-50 text-teal-700'
                      : step.tone === 'sky'
                        ? 'bg-sky-50 text-sky-700'
                        : step.tone === 'amber'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  <step.icon className="size-4" />
                </span>
                <p className="mt-2 text-[12.5px] font-semibold text-slate-900">{step.title}</p>
                <p className="mt-0.5 font-mono text-[10.5px] leading-snug text-slate-500">{step.sub}</p>
              </div>
              {i < 3 ? <ArrowRight className="size-4 shrink-0 text-teal-500" aria-hidden="true" /> : null}
            </div>
          ))}
        </div>
      </div>

      <H2 id="reports">The four reports</H2>
      <FeatureGrid>
        <FeatureCard icon={FileSpreadsheet} title="Trial Balance" tone="teal">
          One row per account with total debits, credits and net balance from <Code>view_trial_balance</Code>, across
          posted entries only. Totals should always balance; the account type chips and CSV export help the finance
          team reconcile.
        </FeatureCard>
        <FeatureCard icon={TrendingUp} title="Profit & Loss" tone="emerald">
          Monthly revenue and expense by account from <Code>view_profit_and_loss</Code>, with period selection,
          revenue/expense bar and area charts, and computed net profit and margin.
        </FeatureCard>
        <FeatureCard icon={Landmark} title="Balance Sheet" tone="sky">
          Assets, liabilities and equity grouped from the trial balance, with current-period earnings folded into
          equity and a live check that Assets = Liabilities + Equity.
        </FeatureCard>
        <FeatureCard icon={CircleDollarSign} title="VAT Summary" tone="amber">
          Monthly output VAT, input VAT and net VAT due from <Code>view_vat_summary</Code> — built for the UAE 5% VAT
          return — with a monthly chart and export.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="views">How the views compute</H2>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['View', 'Grain', 'Formula']}
        rows={[
          [
            <Code key="c">view_trial_balance</Code>,
            'entity × account',
            'Joins journal_lines to posted journal_entries. total_debit = Σ debit_base; total_credit = Σ credit_base; net_balance = total_debit − total_credit.',
          ],
          [
            <Code key="c">view_profit_and_loss</Code>,
            'entity × month × account',
            'Revenue accounts: credit_base − debit_base. Expense accounts: debit_base − credit_base. Grouped by DATE_TRUNC(\'month\', entry_date).',
          ],
          [
            <Code key="c">view_vat_summary</Code>,
            'entity × month',
            'For system_tag OUTPUT_VAT: Σ(credit_base − debit_base). For INPUT_VAT: Σ(debit_base − credit_base). net_vat = output_vat − input_vat.',
          ],
          [
            <Code key="c">view_balance_sheet</Code>,
            'entity × account type / account',
            'Assets = net_balance; Liabilities and Equity = −net_balance, derived from view_trial_balance for posted entries.',
          ],
        ]}
      />
      <Callout type="note" title="security_invoker views">
        <p>
          All four views are created <Code>WITH (security_invoker = true)</Code>, so querying them respects the RLS
          policies on <Code>journal_entries</Code> and <Code>journal_lines</Code>. Only owner, finance admin and
          project manager can read them; field staff queries return no rows and the web/mobile routes are hidden by{' '}
          <Code>view_reports</Code>.
        </p>
      </Callout>
      <CodeBlock
        language="sql"
        filename="packages/database/supabase/migrations/views.sql (trial balance + VAT)"
        code={`CREATE OR REPLACE VIEW public.view_trial_balance
WITH (security_invoker = true) AS
SELECT
    je.entity_id,
    jl.account_id,
    SUM(jl.debit_base)  AS total_debit,
    SUM(jl.credit_base) AS total_credit,
    SUM(jl.debit_base) - SUM(jl.credit_base) AS net_balance
FROM public.journal_lines jl
JOIN public.journal_entries je ON je.id = jl.journal_entry_id
WHERE je.status = 'posted'
GROUP BY je.entity_id, jl.account_id;

CREATE OR REPLACE VIEW public.view_vat_summary
WITH (security_invoker = true) AS
SELECT
    je.entity_id,
    DATE_TRUNC('month', je.entry_date)::DATE AS month,
    SUM(CASE WHEN coa.system_tag = 'OUTPUT_VAT'
             THEN jl.credit_base - jl.debit_base ELSE 0 END) AS output_vat,
    SUM(CASE WHEN coa.system_tag = 'INPUT_VAT'
             THEN jl.debit_base - jl.credit_base ELSE 0 END) AS input_vat
FROM public.journal_lines jl
JOIN public.journal_entries je ON je.id = jl.journal_entry_id
JOIN public.chart_of_accounts coa ON coa.id = jl.account_id
WHERE je.status = 'posted'
GROUP BY je.entity_id, DATE_TRUNC('month', je.entry_date);`}
      />

      <H2 id="currency">Multi-currency reporting</H2>
      <P>
        Each entity reports in its own base currency (Pulse in AED, NexLedger Consulting in USD). Journals and claims
        carry their transaction currency and an exchange rate; every line stores both transaction amounts and base
        amounts. Reports sum only the <Code>*_base</Code> columns, so a USD receipt in an AED entity contributes its
        AED-converted value everywhere, including the Input VAT line in the VAT summary.
      </P>
      <Table
        columns={['Step', 'Where', 'Behaviour']}
        rows={[
          ['Indicative rate', 'Form (web + mobile)', 'indicativeRate(from, base) from the shared currency table prefills the rate'],
          ['User override', 'Form', 'The rate field remains editable; the stored exchange_rate is authoritative'],
          ['Base conversion', 'Postgres', 'ROUND(amount * exchange_rate, 2) into debit_base / credit_base / vat_amount_base'],
          ['Aggregation', 'Views', 'All report figures are sums of *_base columns only'],
          ['Display', 'Client', 'formatMoney(amount, baseCurrency) with tabular numerals'],
        ]}
      />

      <H2 id="period">Period selection and CSV export</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Period controls</strong> — P&amp;L, Balance Sheet and VAT views expose
            a period / month selector; Trial Balance shows the live lifetime position for the entity.
          </>,
          <>
            <strong className="text-slate-800">Charts</strong> — web uses Recharts (area/bar/donut); mobile renders
            compact SVG charts; both use the same chart palette defined by design tokens.
          </>,
          <>
            <strong className="text-slate-800">CSV export (web)</strong> — every report tab, plus the claims, ledger
            and project grids, can be downloaded as CSV straight from the browser.
          </>,
          <>
            <strong className="text-slate-800">Realtime</strong> — journal_entries changes trigger cache invalidation,
            so an approval on the field phone refreshes the manager&apos;s open report tab.
          </>,
        ]}
      />

      <ScreenshotGallery
        items={[
          {
            src: '/assets/webScreens/financialReportScreen.png',
            alt: 'NexLedger web financial reports with trial balance, P&L, balance sheet and VAT tabs',
            title: 'Web · Financial Reports',
            caption: 'Four tabs, period filters, charts and CSV export driven by the reporting views.',
          },
          {
            src: '/assets/webScreens/dashboardScreen.png',
            alt: 'NexLedger web dashboard with KPI cards, revenue vs expense chart and VAT position',
            title: 'Web · Dashboard KPIs',
            caption: 'The same views power KPI cards, revenue vs expenses charts and the VAT position card.',
          },
        ]}
      />
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/financialReportScreen.png',
            alt: 'NexLedger mobile financial reports screen',
            title: 'Mobile · Reports',
            caption: 'Trial Balance, P&L with period picker, Balance Sheet check and VAT summary.',
          },
          {
            src: '/assets/mobileScreens/chartOfAccountScreen.png',
            alt: 'NexLedger mobile chart of accounts with live balances',
            title: 'Mobile · Chart of accounts',
            caption: 'Accounts grouped by type with balances derived from the trial balance view.',
          },
          {
            src: '/assets/mobileScreens/homeScreen.png',
            alt: 'NexLedger mobile dashboard with KPIs and charts',
            title: 'Mobile · Dashboard',
            caption: 'Manager KPIs and charts refreshed whenever journals change.',
          },
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/accounting-engine', title: 'Accounting Engine', description: 'Double-entry, COA, formulas and shared computations.', icon: Landmark },
          { href: '/docs/shared-package', title: 'Shared Package', description: 'computeTrialBalance, computeProfitAndLoss, computeVatSummary, computeBalanceSheet.', icon: Package },
          { href: '/docs/screens/web', title: 'Web Screens Gallery', description: 'Full-size screenshots of reports and dashboards.', icon: Monitor },
          { href: '/docs/roadmap', title: 'Limitations & Roadmap', description: 'What reporting does not yet cover (e.g. cash-flow statement).', icon: BookOpen },
        ]}
      />
    </>
  );
}
