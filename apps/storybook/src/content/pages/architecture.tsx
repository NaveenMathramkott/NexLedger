import {
  Check,
  Database,
  FileText,
  KeyRound,
  Layers,
  Lock,
  Monitor,
  Radio,
  ShieldCheck,
  Smartphone,
  Wallet,
  Zap,
} from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { ScreenshotGallery } from '@/components/docs/gallery';
import {
  ArchitectureDiagram,
  DataFlowDiagram,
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

const Yes = () => (
  <span className="flex justify-center">
    <Check className="size-4 text-teal-600" strokeWidth={2.5} />
  </span>
);
const No = () => (
  <span className="flex justify-center text-slate-300" aria-label="Not allowed">
    —
  </span>
);

/* =============================== Architecture ============================= */

export function ArchitecturePage() {
  return (
    <>
      <Lead>
        NexLedger is a layered system with deliberately thin clients: both apps render UI and cache data, while a
        shared TypeScript package owns domain logic and PostgreSQL owns the truth. There is no custom application
        server — Supabase exposes the database securely over HTTP and WebSockets.
      </Lead>

      <H2 id="system-diagram">System diagram</H2>
      <ArchitectureDiagram />
      <P>
        Every request starts with the signed-in user&apos;s JWT. PostgREST verifies it, PostgreSQL evaluates Row-Level
        Security against <Code>auth.uid()</Code>, and only rows belonging to entities where the user is an active
        member are returned. Mutations that need cross-table invariants go through <Code>SECURITY DEFINER</Code> RPCs
        or triggers that re-check roles and enforce double-entry rules.
      </P>

      <H2 id="request-lifecycle">Request lifecycle</H2>
      <DataFlowDiagram />
      <Steps>
        <Step title="A screen calls a React Query hook">
          <p>
            Pages and screens never call Supabase directly. They use typed hooks such as <Code>useClaims()</Code> or{' '}
            <Code>useAccounts()</Code>, keyed by <Code>[key, activeEntityId]</Code>, so switching entity isolates and
            refetches caches automatically.
          </p>
        </Step>
        <Step title="The hook calls the Backend contract">
          <p>
            <Code>api</Code> is a single object implementing the <Code>Backend</Code> interface. On web it is wired to{' '}
            <Code>supabaseBackend</Code> in <Code>apps/web/src/lib/api/supabase.ts</Code>; mobile has an equivalent{' '}
            <Code>api</Code> Module in <Code>apps/mobile/src/lib/api.ts</Code>.
          </p>
        </Step>
        <Step title="Supabase client sends the request">
          <p>
            Reads use <Code>.from(table).select(...)</Code>, writes use <Code>.insert / .update</Code>, invariants use{' '}
            <Code>.rpc(name, args)</Code>, files use <Code>storage.from(&apos;receipts&apos;)</Code>, and changes stream
            over a Realtime channel.
          </p>
        </Step>
        <Step title="PostgreSQL enforces access">
          <p>
            RLS policies evaluate <Code>is_entity_member(entity_id)</Code> or{' '}
            <Code>has_entity_role(entity_id, roles)</Code>. Unauthorized rows are invisible or rejected regardless of
            what the client asked for.
          </p>
        </Step>
        <Step title="Cache updates and the UI renders">
          <p>
            React Query stores results. Mutations call <Code>invalidateQueries()</Code>; Realtime events on{' '}
            <Code>expense_claims</Code>, <Code>workforce_shifts</Code> and <Code>journal_entries</Code> invalidate the
            cache on every connected client.
          </p>
        </Step>
      </Steps>

      <H2 id="responsibilities">Layer responsibilities</H2>
      <Table
        columns={['Layer', 'Where', 'Owns']}
        rows={[
          [
            'Presentation',
            'apps/web/src/app, apps/web/src/components · apps/mobile/src/screens, components',
            'Routing, layout, role-aware navigation, forms, charts, sheets/dialogs, loading and empty states',
          ],
          [
            'Client state',
            'AppContext + React Query (both apps)',
            'Session profile, memberships, active entity and role, query cache, toast feedback',
          ],
          [
            'Data access',
            'apps/web/src/lib/api/* · apps/mobile/src/lib/api.ts, queries.ts',
            'One typed API surface per client: auth, CRUD, RPC calls, storage uploads and signed URLs',
          ],
          [
            'Shared domain',
            'packages/shared/src',
            'Mirror types of the schema, RBAC matrix, currency math, zod schemas and accounting computations',
          ],
          [
            'Backend platform',
            'Supabase (Auth, PostgREST, RPC, Storage, Realtime)',
            'Identity, row-level authorisation, atomic functions, private receipt files and change notifications',
          ],
          [
            'Database',
            'packages/database/supabase/migrations',
            'Schema, constraints, RLS policies, triggers, reporting views, grants',
          ],
        ]}
      />

      <H2 id="client-state">Session, entity and query state</H2>
      <P>
        On web, <Code>AppProvider</Code> loads <Code>api.getAuthContext()</Code> once on mount, subscribes to{' '}
        <Code>supabase.auth.onAuthStateChange</Code>, and stores the chosen entity per user in{' '}
        <Code>localStorage</Code> under <Code>nexledger.activeEntity.&lt;userId&gt;</Code>. On mobile,{' '}
        <Code>AppContext</Code> mirrors the same shape and remembers the active entity in AsyncStorage. In both apps,
        the resolved context is:
      </P>
      <CodeBlock
        language="ts"
        filename="AuthContext shape"
        code={`interface AuthContext {
  profile: Profile;
  memberships: Array<{
    entity: Entity;
    role: 'owner' | 'finance_admin' | 'project_manager' | 'field_staff';
    member_id: string;
  }>;
}`}
      />
      <P>
        Entity-scoped queries share one helper, so every hook is automatically parameterised by the active entity and
        cleared when the user switches workspace or signs out:
      </P>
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

export const useAccounts = () => useEntityQuery('accounts', (id) => api.listAccounts(id));
export const useClaims = () => useEntityQuery('claims', (id) => api.listClaims(id));
export const useTrialBalance = () => useEntityQuery('trial-balance', (id) => api.getTrialBalance(id));`}
      />

      <H2 id="realtime">Realtime invalidation</H2>
      <RealtimeDiagram />
      <P>
        Both apps subscribe to <Code>postgres_changes</Code> for the three operational tables. The handler does not
        patch cache entries by hand — it invalidates React Query so the server remains the source of truth. Web uses
        the channel name <Code>nexledger-operational-sync</Code> and mobile uses{' '}
        <Code>nexledger-mobile-operational-sync</Code>, so multiple clients can coexist.
      </P>
      <CodeBlock
        language="ts"
        filename="apps/web/src/hooks/use-realtime.ts"
        code={`export function useRealtimeSync() {
  const qc = useQueryClient();
  const { auth } = useApp();

  useEffect(() => {
    if (!auth) return;
    const sb = getSupabase();
    if (!sb) return;

    const channel = sb
      .channel('nexledger-operational-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_claims' }, () => {
        void qc.invalidateQueries();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workforce_shifts' }, () => {
        void qc.invalidateQueries();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'journal_entries' }, () => {
        void qc.invalidateQueries();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [auth, qc]);
}`}
      />
      <Callout type="note" title="Realtime respects RLS">
        <p>
          Supabase Realtime applies Row-Level Security when authorising subscriptions for Postgres Changes, so a
          client only receives change events for rows it is allowed to read.
        </p>
      </Callout>

      <H2 id="security-layers">Security in three layers</H2>
      <FeatureGrid cols={3}>
        <FeatureCard icon={ShieldCheck} title="UI affordances" tone="teal">
          Buttons, tabs and routes are hidden or disabled with <Code>can(role, permission)</Code> so users only see
          meaningful actions.
        </FeatureCard>
        <FeatureCard icon={Lock} title="Row-Level Security" tone="emerald">
          Every table has RLS enabled with policies keyed to entity membership and role. Postgres is the enforcement
          point.
        </FeatureCard>
        <FeatureCard icon={Zap} title="Guarded RPCs" tone="amber">
          Journal posting, entity creation and claim auto-posting re-check roles and accounting invariants inside{' '}
          <Code>SECURITY DEFINER</Code> functions and triggers.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="stack">Technology stack</H2>
      <Table
        columns={['Concern', 'Web portal', 'Mobile app']}
        rows={[
          ['Framework', 'Next.js 16.5 App Router, React 19.3', 'Expo SDK 58, React Native 0.88, React 19.3'],
          ['Language', 'TypeScript 5.9 (strict)', 'TypeScript 6.0 (strict)'],
          ['Routing', 'File-based App Router under src/app', 'React Navigation 7 (native-stack + bottom-tabs)'],
          ['Styling', 'Tailwind CSS v4 tokens, Radix primitives', 'StyleSheet tokens in src/theme.ts, Feather icons'],
          ['Server state', 'TanStack React Query 5', 'TanStack React Query 5'],
          ['Backend SDK', '@supabase/supabase-js + @supabase/ssr', '@supabase/supabase-js + AsyncStorage'],
          ['Forms', 'React Hook Form + zod resolver', 'Controlled inputs validated with shared zod schemas'],
          ['Charts', 'Recharts (area, bar, donut)', 'react-native-svg custom charts'],
          ['Device', 'Browser APIs, CSV downloads', 'expo-image-picker, expo-location, expo-haptics, expo-linear-gradient'],
        ]}
      />

      <H2 id="principles">Architecture principles</H2>
      <List
        items={[
          <>
            <strong className="text-slate-800">Database as the security boundary.</strong> Client checks improve UX;
            RLS and RPC guards provide the actual guarantee.
          </>,
          <>
            <strong className="text-slate-800">One source of truth for rules.</strong> Accounting math, types, RBAC and
            form schemas live in <Code>@nexledger/shared</Code> and are imported by both apps.
          </>,
          <>
            <strong className="text-slate-800">Server-side invariants for anything financial.</strong> Journals must
            balance in Postgres, whether posted manually or by the claim trigger.
          </>,
          <>
            <strong className="text-slate-800">Small, explicit backend surface.</strong> One <Code>Backend</Code>{' '}
            interface / <Code>api</Code> object wraps every query, RPC and storage call the UI needs.
          </>,
          <>
            <strong className="text-slate-800">Derived reporting, not stored totals.</strong> Trial Balance, P&amp;L,
            VAT and Balance Sheet are views/computations over posted journal lines.
          </>,
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/supabase', title: 'Supabase Integration', description: 'Env validation, clients, auth and storage.', icon: Database },
          { href: '/docs/database', title: 'Database Schema', description: 'Tables, enums, indexes and seed content.', icon: Layers },
          { href: '/docs/security', title: 'Security & RLS', description: 'The permission matrix and policies in detail.', icon: ShieldCheck },
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'Atomic journal posting and onboarding RPC.', icon: Zap },
        ]}
      />
    </>
  );
}

/* ============================= Supabase integration ======================= */

export function SupabasePage() {
  return (
    <>
      <Lead>
        NexLedger is <strong className="font-semibold text-slate-800">Supabase-only</strong>. The web and mobile apps
        share the same project and therefore the same data, users, reports and files in real time. This page covers
        how the clients connect, authenticate, query, upload receipts and react to changes.
      </Lead>

      <H2 id="environment">Environment and client creation</H2>
      <P>
        Each app reads two public environment variables at build/dev time. The client is created lazily and stored as a
        module-level singleton, so screens can call <Code>getSupabase()</Code> (nullable) or{' '}
        <Code>requireSupabase()</Code> (throws a helpful message) without re-instantiating.
      </P>
      <CodeBlock
        language="ts"
        filename="apps/web/src/lib/supabase/client.ts"
        code={`const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)?.trim();

export const hasSupabaseEnv = Boolean(url && anonKey);

export function getSupabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return browserClient;
}`}
      />
      <Table
        columns={['Variable', 'App', 'Required', 'Notes']}
        rows={[
          [<Code key="c">NEXT_PUBLIC_SUPABASE_URL</Code>, 'web · .env.local', 'Yes', 'Project URL from Supabase → Project Settings → Data API'],
          [<Code key="c">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Code>, 'web · .env.local', 'Yes*', 'Modern publishable key (sb_publishable_…); *an older anon key is accepted as NEXT_PUBLIC_SUPABASE_ANON_KEY'],
          [<Code key="c">EXPO_PUBLIC_SUPABASE_URL</Code>, 'mobile · .env', 'Yes', 'Same project URL; restart Expo after changes'],
          [<Code key="c">EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Code>, 'mobile · .env', 'Yes*', 'Modern publishable key; EXPO_PUBLIC_SUPABASE_ANON_KEY is accepted as fallback'],
        ]}
      />
      <Callout type="warning" title="Missing env does not crash the bundle">
        <p>
          When credentials are absent, <Code>hasSupabaseEnv</Code> is false. The web login screen renders a{' '}
          <strong>Supabase not configured</strong> banner and both apps surface{' '}
          <Code>SUPABASE_ENV_ERROR</Code> instead of making requests. There is no mock backend to fall back on.
        </p>
      </Callout>

      <H2 id="clients">Web vs mobile Supabase clients</H2>
      <Table
        columns={['Aspect', 'Web (@supabase/ssr)', 'Mobile (@supabase/supabase-js)']}
        rows={[
          ['Factory', <Code key="c">createBrowserClient(url, anonKey, options)</Code>, <Code key="c">createClient(url, anonKey, {'{ auth }'})</Code>],
          ['Session storage', 'Browser storage managed by @supabase/ssr', <><Code key="c">AsyncStorage</Code> (persistent across restarts)</>],
          ['Session options', <Code key="c">persistSession · autoRefreshToken · detectSessionInUrl</Code>, <Code key="c">persistSession · autoRefreshToken · detectSessionInUrl: false</Code>],
          ['Locations', <Code key="c">apps/web/src/lib/supabase/client.ts</Code>, <Code key="c">apps/mobile/src/lib/supabase.ts</Code>],
          ['Real-time channel', <Code key="c">nexledger-operational-sync</Code>, <Code key="c">nexledger-mobile-operational-sync</Code>],
        ]}
      />

      <H2 id="auth">Authentication flow</H2>
      <Steps>
        <Step title="Sign in or sign up">
          <p>
            Web calls <Code>api.signIn(email, password)</Code> → <Code>supabase.auth.signInWithPassword</Code>, or{' '}
            <Code>api.signUp(...)</Code> → <Code>supabase.auth.signUp</Code> with{' '}
            <Code>options.data.full_name</Code>. Mobile calls the same Supabase Auth methods directly in its{' '}
            <Code>api</Code> module.
          </p>
        </Step>
        <Step title="Profile row is created by a trigger">
          <p>
            A database trigger <Code>on_auth_user_created</Code> inserts into <Code>profiles</Code> using{' '}
            <Code>raw_user_meta_data-&gt;&gt;&apos;full_name&apos;</Code> (falling back to the email local part). No
            client-side profile creation is required.
          </p>
        </Step>
        <Step title="Load the auth context">
          <p>
            <Code>getAuthContext()</Code> calls <Code>auth.getUser()</Code>, fetches the user&apos;s profile, then
            loads active <Code>entity_members</Code> with their joined <Code>entities</Code>. The result is{' '}
            <Code>{'{ profile, memberships }'}</Code>; if there is no session it returns <Code>null</Code>.
          </p>
        </Step>
        <Step title="Persist the active entity">
          <p>
            The app picks the stored entity if the user is still a member, otherwise the first membership. Choosing a
            different entity invalidates React Query so every hook refetches for the new scope.
          </p>
        </Step>
        <Step title="React to session changes">
          <p>
            Web subscribes to <Code>onAuthStateChange</Code>: <Code>SIGNED_OUT</Code> clears the query cache, while{' '}
            <Code>SIGNED_IN</Code>, <Code>TOKEN_REFRESHED</Code> and <Code>USER_UPDATED</Code> refresh the auth
            context. Mobile relies on the Supabase client&apos;s auto-refresh and its AppContext refresh helpers.
          </p>
        </Step>
      </Steps>
      <P>
        Signing up may require email confirmation depending on project settings. If <Code>signUp</Code> returns no
        session, the UI informs the user to confirm their email before signing in.
      </P>

      <H2 id="backend-surface">Backend API surface</H2>
      <P>
        The web <Code>Backend</Code> interface (and the mobile <Code>api</Code> object) covers every operation the
        product needs. All methods take an <Code>entityId</Code> where relevant; Postgres RLS enforces that the caller
        actually belongs to that entity.
      </P>
      <Table
        columns={['Area', 'Methods', 'Supabase mechanism']}
        rows={[
          ['Auth', <Code key="c">getAuthContext, signIn, signUp, signOut</Code>, 'Auth + profiles / entity_members / entities selects'],
          ['Entities & team', <Code key="c">createEntity, listMembers, updateMemberRole, listProfiles</Code>, <><Code key="c">rpc(&apos;create_entity_with_default_coa&apos;)</Code>; table CRUD under RLS</>],
          ['Chart of accounts', <Code key="c">listAccounts, createAccount</Code>, 'chart_of_accounts select / insert'],
          ['General ledger', <Code key="c">listJournals, postJournal</Code>, 'journal_entries + journal_lines selects; rpc(post_journal_entry)'],
          ['Expense claims', <Code key="c">listClaims, submitClaim, approveClaim, rejectClaim, markClaimPaid, getReceiptUrl</Code>, 'receipts upload, expense_claims insert/update, storage createSignedUrl'],
          ['Projects', <Code key="c">listProjects, createProject</Code>, 'projects select / insert'],
          ['Workforce', <Code key="c">listShifts, createShift, updateShiftStatus</Code>, 'workforce_shifts select / insert / update'],
          ['Audit', <Code key="c">listAuditLogs</Code>, 'audit_logs select (owner / finance_admin only via RLS)'],
          ['Reports', <Code key="c">getTrialBalance, getProfitAndLoss, getVatSummary</Code>, 'Reporting views: view_trial_balance, view_profit_and_loss, view_vat_summary'],
        ]}
      />
      <CodeBlock
        language="ts"
        filename="apps/web/src/lib/api/types.ts (excerpt)"
        code={`export interface Backend {
  getAuthContext(): Promise<AuthContext | null>;
  signIn(email: string, password: string): Promise<AuthContext>;
  signUp(input: { full_name: string; email: string; password: string }): Promise<AuthContext>;
  signOut(): Promise<void>;

  createEntity(input: CreateEntityInput): Promise<string>;
  listMembers(entityId: string): Promise<MemberWithProfile[]>;
  updateMemberRole(memberId: string, role: EntityRole): Promise<void>;

  listAccounts(entityId: string): Promise<Account[]>;
  createAccount(entityId: string, input: CreateAccountInput): Promise<Account>;

  listJournals(entityId: string): Promise<{ entries: JournalEntry[]; lines: JournalLine[] }>;
  postJournal(entityId: string, input: PostJournalInput): Promise<JournalEntry>;

  listClaims(entityId: string): Promise<ExpenseClaim[]>;
  approveClaim(entityId: string, claimId: string, reviewerId: string): Promise<ExpenseClaim>;
  getReceiptUrl(path: string): Promise<string | null>;
  // ... projects, workforce, audit and reporting methods
}`}
      />

      <H2 id="receipts">Receipts in private Storage</H2>
      <P>
        Receipt images and PDFs are uploaded to the private <Code>receipts</Code> bucket using the path convention{' '}
        <Code>{'{entity_id}/{user_id}/{filename}'}</Code>. Names are sanitised on the client before upload. Storage
        policies validate the first two folders against membership and the caller&apos;s uid, so a user cannot upload
        into another entity or another user&apos;s folder.
      </P>
      <Steps>
        <Step title="Submit claim with optional file">
          <p>
            Web uploads a <Code>File</Code>; mobile uploads from a local URI using a <Code>FormData</Code> part or
            ArrayBuffer. The public URL is not stored — only the object path in <Code>expense_claims.receipt_path</Code>.
          </p>
        </Step>
        <Step title="Insert the claim row">
          <p>
            A claim is inserted with status <Code>submitted</Code> (or <Code>draft</Code>). The RLS INSERT policy
            requires membership, <Code>submitted_by = auth.uid()</Code> and a status in{' '}
            <Code>(&apos;draft&apos;, &apos;submitted&apos;)</Code> so nobody can self-approve.
          </p>
        </Step>
        <Step title="View with a signed URL">
          <p>
            <Code>getReceiptUrl(path)</Code> calls <Code>storage.from(&apos;receipts&apos;).createSignedUrl(path, 600)</Code>{' '}
            — a 10-minute link minted only if the SELECT storage policy allows the caller to read that object.
          </p>
        </Step>
      </Steps>
      <CodeBlock
        language="ts"
        filename="upload path + signed URL pattern"
        code={`const path = \`\${entityId}/\${userId}/\${sanitizeFilename(file.name)}\`;

await supabase.storage.from('receipts').upload(path, file, { upsert: false });
// claim row stores only the object path
await supabase.from('expense_claims').insert({ /* ... */ receipt_path: path });

// later, to preview:
const { data } = await supabase.storage.from('receipts').createSignedUrl(path, 60 * 10);
const url = data?.signedUrl ?? null;`}
      />

      <H2 id="react-query">React Query integration</H2>
      <P>
        Web configures a <Code>QueryClient</Code> with a 10-second <Code>staleTime</Code>, one retry and no
        refetch-on-focus. Mobile uses a 20-second <Code>staleTime</Code>. Hooks wrap the backend and report views:
      </P>
      <Table
        columns={['Hook', 'Query key', 'Backend call']}
        rows={[
          [<Code key="c">useAccounts</Code>, <Code key="c">['accounts', entityId]</Code>, 'api.listAccounts'],
          [<Code key="c">useJournals</Code>, <Code key="c">['journals', entityId]</Code>, 'api.listJournals'],
          [<Code key="c">useClaims</Code>, <Code key="c">['claims', entityId]</Code>, 'api.listClaims'],
          [<Code key="c">useProjects</Code>, <Code key="c">['projects', entityId]</Code>, 'api.listProjects'],
          [<Code key="c">useShifts</Code>, <Code key="c">['shifts', entityId]</Code>, 'api.listShifts'],
          [<Code key="c">useMembers / useProfiles</Code>, <Code key="c">['members', entityId] / ['profiles']</Code>, 'api.listMembers / api.listProfiles'],
          [<Code key="c">useAuditLogs</Code>, <Code key="c">['audit-logs', entityId]</Code>, 'api.listAuditLogs'],
          [<Code key="c">useTrialBalance / useProfitAndLoss / useVatSummary</Code>, 'report keys + entityId', 'Reporting view selects'],
        ]}
      />
      <Callout type="tip" title="Mutations invalidate, never guess">
        <p>
          After approving a claim, creating a journal or saving a shift, the client calls{' '}
          <Code>invalidateQueries()</Code>. Because the DB trigger may create a journal entry and update several
          views, refetching everything for the active entity is simpler and always consistent. Realtime does the same
          for other connected clients.
        </p>
      </Callout>

      <H2 id="realtime">Realtime subscriptions</H2>
      <RealtimeDiagram />
      <P>
        The migration adds <Code>expense_claims</Code>, <Code>workforce_shifts</Code> and{' '}
        <Code>journal_entries</Code> to the <Code>supabase_realtime</Code> publication (idempotently). Both apps mount{' '}
        <Code>useRealtimeSync()</Code> in their authenticated shell, and remove the channel on unmount. See the code
        in <InlineLink href="/docs/architecture#realtime">System Architecture → Realtime invalidation</InlineLink>.
      </P>

      <H2 id="errors">Error handling</H2>
      <P>
        Backend helpers unwrap Supabase responses and throw <Code>Error(message)</Code> on failure. On web, query
        errors render error states and mutation failures raise a Sonner toast; on mobile, a custom{' '}
        <Code>ToastContext</Code> shows animated success/error banners. Empty states explain what to do next rather
        than showing blank tables.
      </P>
      <CodeBlock
        language="ts"
        filename="apps/mobile/src/lib/api.ts"
        code={`async function unwrap<T>(promise: PromiseLike<{ data: T | null; error: { message: string } | null }>) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data as T;
}`}
      />

      <ContinueReading
        links={[
          { href: '/docs/database', title: 'Database Schema', description: 'The tables and enums behind every API call.', icon: Database },
          { href: '/docs/security', title: 'Security & RLS', description: 'Policies that decide what each request can see.', icon: ShieldCheck },
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'Atomic functions used for journals and onboarding.', icon: Zap },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'Trace a receipt from upload to balanced journal.', icon: FileText },
        ]}
      />
    </>
  );
}

/* ================================= Security =============================== */

export function SecurityPage() {
  return (
    <>
      <Lead>
        Access control in NexLedger is role-based and entity-scoped. The same matrix exists twice on purpose: as{' '}
        <Code>can(role, permission)</Code> in <Code>@nexledger/shared</Code> to shape the UI, and as PostgreSQL
        Row-Level Security policies to enforce what data can actually be read or written.
      </Lead>

      <H2 id="roles">The four entity roles</H2>
      <FeatureGrid cols={2}>
        <FeatureCard icon={ShieldCheck} title="Owner" tone="teal">
          Full access including entity settings, members and the audit trail. In the seed, Aisha is an owner of both
          entities.
        </FeatureCard>
        <FeatureCard icon={Wallet} title="Finance Admin" tone="emerald">
          Posts journals, manages accounts, approves &amp; pays claims, files VAT, manages projects/shifts/members and
          views audit. Omar holds this role in NexLedger Consulting.
        </FeatureCard>
        <FeatureCard icon={Layers} title="Project Manager" tone="sky">
          Approves team claims, manages projects &amp; shifts, views ledger and reports. Cannot post journals or manage
          accounts. Omar holds this role in Pulse.
        </FeatureCard>
        <FeatureCard icon={Smartphone} title="Field Staff" tone="violet">
          Submits expense claims and views personal shifts, claims and dashboard. Cannot see the ledger, reports or
          audit logs. Priya and Daniel are field staff.
        </FeatureCard>
      </FeatureGrid>

      <H2 id="matrix">Permission matrix</H2>
      <P>
        <Code>Permission</Code> is a union of 12 capabilities. <Code>can(role, permission)</Code> looks up the allowed
        roles for that capability:
      </P>
      <Table
        minWidthClass="min-w-[620px]"
        columns={['Permission', 'Owner', 'Finance Admin', 'Project Manager', 'Field Staff']}
        rows={[
          ['view_ledger', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <No key="4" />],
          ['manage_ledger', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
          ['view_reports', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <No key="4" />],
          ['review_claims', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <No key="4" />],
          ['submit_claims', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <Yes key="4" />],
          ['mark_claims_paid', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
          ['manage_projects', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <No key="4" />],
          ['manage_shifts', <Yes key="1" />, <Yes key="2" />, <Yes key="3" />, <No key="4" />],
          ['manage_accounts', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
          ['manage_members', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
          ['view_audit', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
          ['manage_entity', <Yes key="1" />, <Yes key="2" />, <No key="3" />, <No key="4" />],
        ]}
      />
      <CodeBlock
        language="ts"
        filename="packages/shared/src/permissions.ts"
        code={`const MATRIX: Record<Permission, EntityRole[]> = {
  view_ledger: ['owner', 'finance_admin', 'project_manager'],
  manage_ledger: ['owner', 'finance_admin'],
  view_reports: ['owner', 'finance_admin', 'project_manager'],
  review_claims: ['owner', 'finance_admin', 'project_manager'],
  submit_claims: ['owner', 'finance_admin', 'project_manager', 'field_staff'],
  mark_claims_paid: ['owner', 'finance_admin'],
  manage_projects: ['owner', 'finance_admin', 'project_manager'],
  manage_shifts: ['owner', 'finance_admin', 'project_manager'],
  manage_accounts: ['owner', 'finance_admin'],
  manage_members: ['owner', 'finance_admin'],
  view_audit: ['owner', 'finance_admin'],
  manage_entity: ['owner', 'finance_admin'],
};

export function can(role: EntityRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return MATRIX[permission].includes(role);
}`}
      />

      <H2 id="rls-helpers">RLS helper functions</H2>
      <P>
        Rather than repeating subqueries in every policy, two <Code>STABLE SECURITY DEFINER</Code> SQL functions
        resolve the caller&apos;s relationship to an entity. They read <Code>auth.uid()</Code> from the verified JWT:
      </P>
      <CodeBlock
        language="sql"
        filename="packages/database/supabase/migrations/rls.sql"
        code={`CREATE OR REPLACE FUNCTION public.is_entity_member(p_entity_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
    );
$$;

CREATE OR REPLACE FUNCTION public.has_entity_role(p_entity_id UUID, p_roles public.entity_role[])
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
          AND role = ANY(p_roles)
    );
$$;`}
      />

      <H2 id="policies">Policy summary by table</H2>
      <P>
        RLS is enabled on all ten tables. The policies below are written with <Code>DROP POLICY IF EXISTS</Code> before
        creation so the migration can be re-run safely.
      </P>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['Table', 'SELECT', 'Write (INSERT / UPDATE / DELETE)']}
        rows={[
          [
            'profiles',
            'Own profile, or anyone sharing an entity with you',
            'UPDATE own profile only (UPDATE USING auth.uid() = id)',
          ],
          [
            'entities',
            'Members of the entity, or its creator',
            'INSERT by any authenticated user with created_by = auth.uid(); no direct update/delete policy',
          ],
          [
            'entity_members',
            'Any active member of the entity',
            'ALL for owner / finance_admin in that entity',
          ],
          [
            'chart_of_accounts',
            'Any active member of the entity',
            'ALL for owner / finance_admin in that entity',
          ],
          [
            'journal_entries',
            'owner / finance_admin / project_manager',
            'ALL for owner / finance_admin in that entity',
          ],
          [
            'journal_lines',
            'owner / finance_admin / project_manager',
            'No direct write policy — inserted by post_journal_entry / trigger (SECURITY DEFINER)',
          ],
          [
            'projects',
            'Any active member',
            'ALL for owner / finance_admin / project_manager',
          ],
          [
            'workforce_shifts',
            'Staff see own shifts; managers/finance/owner see all in entity',
            'Staff may UPDATE own shift (clock-in/out); managers/finance/owner manage all',
          ],
          [
            'expense_claims',
            'Submitter sees own claims; owner / finance_admin / project_manager see all in entity',
            'Members INSERT own claim only with status draft/submitted; owner / finance_admin / project_manager UPDATE (review/approve/reject/paid)',
          ],
          [
            'audit_logs',
            'owner / finance_admin only',
            'No client write policies — rows are written by the SECURITY DEFINER audit trigger',
          ],
        ]}
      />

      <H2 id="storage-policies">Storage policies for receipts</H2>
      <P>
        The <Code>receipts</Code> bucket is private (<Code>public = false</Code>). Object names must follow{' '}
        <Code>{'{entity_id}/{user_id}/{filename}'}</Code>, and policies extract folders with{' '}
        <Code>storage.foldername(name)</Code>:
      </P>
      <List
        items={[
          <>
            <strong className="text-slate-800">INSERT</strong> — authenticated users may upload when the first folder
            is the UUID of an entity they belong to and the second folder equals their own <Code>auth.uid()</Code>.
          </>,
          <>
            <strong className="text-slate-800">SELECT</strong> — allowed for the uploader (own second folder) or for
            owner / finance_admin / project_manager of the entity in the first folder. Signed URLs are only minted if
            this policy passes.
          </>,
          <>
            <strong className="text-slate-800">No UPDATE / DELETE policies</strong> — uploaded receipts are treated as
            immutable evidence; clients cannot overwrite or remove them through the API.
          </>,
        ]}
      />
      <CodeBlock
        language="sql"
        filename="storage policy excerpt"
        code={`CREATE POLICY "Members can upload receipts to their entity folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'receipts' AND
    (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' AND
    public.is_entity_member((storage.foldername(name))[1]::UUID) AND
    (storage.foldername(name))[2] = auth.uid()::TEXT
);`}
      />

      <H2 id="audit">Audit trail</H2>
      <P>
        <Code>log_audit_event()</Code> is attached to <Code>journal_entries</Code> and <Code>expense_claims</Code>. On
        INSERT, UPDATE or DELETE it writes a row into <Code>audit_logs</Code> containing the entity, actor (
        <Code>auth.uid()</Code>), table, record id, action and JSON snapshots (<Code>old_data</Code>,{' '}
        <Code>new_data</Code>). It handles <Code>TG_OP</Code> carefully because <Code>OLD</Code> is unassigned on
        INSERT and <Code>NEW</Code> is unassigned on DELETE.
      </P>
      <List
        items={[
          <>
            Only owner and finance_admin can <Code>SELECT</Code> from <Code>audit_logs</Code>.
          </>,
          <>
            There are no INSERT/UPDATE/DELETE policies for clients, so the log is append-only from the app&apos;s
            perspective; only the trigger (running as definer) writes rows.
          </>,
          <>
            The web Audit Trail page and mobile Audit screen expose search, action/table filters and before/after JSON
            snapshots.
          </>,
        ]}
      />

      <H2 id="grants">API grants</H2>
      <P>
        The storage/realtime migration also states the privilege model explicitly for <Code>authenticated</Code>:
        usage on <Code>public</Code>, table DML and function execute grants. <Code>anon</Code> receives nothing on
        application tables, so every request must be signed in. RLS still filters every row for authenticated users,
        and <Code>SECURITY DEFINER</Code> functions perform their own role checks.
      </P>

      <H2 id="boundaries">Security boundaries and caveats</H2>
      <Callout type="warning" title="Keep these in mind before production">
        <List
          items={[
            <>
              <Code>seed.sql</Code> creates users with a known password in <Code>auth.users</Code> — never run it on a
              production project.
            </>,
            <>
              Entity profile fields cannot be edited after creation from the UI; treat the entity insert policy as the
              only direct write path from clients.
            </>,
            <>
              Any authenticated user can create a new entity (becoming its owner) by design for self-serve onboarding.
              Remove or gate that policy if your business requires approval.
            </>,
            <>
              The <Code>profiles</Code> SELECT policy exposes profiles of people who share any entity with you; review
              it if profile fields become sensitive.
            </>,
          ]}
        />
      </Callout>

      <ContinueReading
        links={[
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'Role checks inside database functions.', icon: Zap },
          { href: '/docs/database', title: 'Database Schema', description: 'See tables and foreign keys protected by RLS.', icon: Database },
          { href: '/docs/flows/onboarding', title: 'Auth & Onboarding', description: 'How entity membership is created in practice.', icon: KeyRound },
          { href: '/docs/web-app', title: 'Web Application', description: 'How permission gating shapes routes and navigation.', icon: Monitor },
        ]}
      />
    </>
  );
}

/* ============================== RPCs & Triggers =========================== */

export function RpcTriggersPage() {
  return (
    <>
      <Lead>
        Critical invariants run inside PostgreSQL so every client gets the same guarantees. Three main routines cover
        atomic journal posting, one-call entity onboarding and automated claim posting; two trigger helpers maintain
        profiles and audit history.
      </Lead>

      <H2 id="post-journal-entry">post_journal_entry</H2>
      <P>
        The only supported way to create a manual journal. It inserts the header and all lines inside one transaction
        and refuses to commit unless base-currency debits equal base-currency credits and at least two valid lines
        exist.
      </P>
      <Table
        columns={['Parameter', 'Type', 'Notes']}
        rows={[
          [<Code key="c">p_entity_id</Code>, 'uuid', 'Target entity; caller must be owner or finance_admin'],
          [<Code key="c">p_entry_date</Code>, 'date', 'Used for entry date and entry number (JE-YYYYMMDD-XXXXXX)'],
          [<Code key="c">p_description</Code>, 'text', 'Header description'],
          [<Code key="c">p_currency</Code>, 'char(3)', 'Transaction currency code (AED, USD, …)'],
          [<Code key="c">p_exchange_rate</Code>, 'numeric', 'Must be > 0; multiplies amounts into base currency'],
          [<Code key="c">p_lines</Code>, 'jsonb', 'Array of { account_id, description, debit_amount, credit_amount, vat_amount }'],
          [<Code key="c">p_reference_type</Code>, 'text', 'Defaults to MANUAL; e.g. INVOICE, EXPENSE_CLAIM'],
          [<Code key="c">p_reference_id</Code>, 'uuid', 'Optional link to a source record'],
        ]}
      />
      <H3>Validation rules</H3>
      <List
        items={[
          <>
            <Code>has_entity_role(p_entity_id, ARRAY[&apos;owner&apos;, &apos;finance_admin&apos;])</Code> must be true,
            otherwise <em>Access denied: Only Finance Admins or Owners can post journal entries.</em>
          </>,
          <>
            At least two lines are required, and <Code>p_exchange_rate</Code> must be greater than zero.
          </>,
          <>
            Each line is converted to base amounts with <Code>ROUND(amount * rate, 2)</Code>; VAT is converted the same
            way into <Code>vat_amount_base</Code>.
          </>,
          <>
            Totals are accumulated in <Code>NUMERIC(14,2)</Code>. If total debit base ≠ total credit base, or total is
            zero, the function raises <em>Unbalanced Journal Entry: Total Debits (%) != Total Credits (%)</em> and the
            whole statement rolls back.
          </>,
          <>
            The journal header is inserted with status <Code>posted</Code> and <Code>created_by = auth.uid()</Code>;
            the function returns the new journal entry UUID.
          </>,
        ]}
      />
      <CodeBlock
        language="sql"
        filename="packages/database/supabase/migrations/rpc_triggers.sql (core)"
        code={`-- insert header (status = 'posted')
INSERT INTO public.journal_entries (
    entity_id, entry_number, entry_date, description,
    reference_type, reference_id, currency, exchange_rate, status, created_by
) VALUES (
    p_entity_id, v_entry_number, p_entry_date, p_description,
    COALESCE(p_reference_type, 'MANUAL'), p_reference_id, p_currency, p_exchange_rate, 'posted', auth.uid()
) RETURNING id INTO v_entry_id;

-- insert each line in transaction + base currency
FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
    v_debit_base  := ROUND(COALESCE((v_line->>'debit_amount')::NUMERIC, 0)  * p_exchange_rate, 2);
    v_credit_base := ROUND(COALESCE((v_line->>'credit_amount')::NUMERIC, 0) * p_exchange_rate, 2);
    v_total_debit_base  := v_total_debit_base  + v_debit_base;
    v_total_credit_base := v_total_credit_base + v_credit_base;
    INSERT INTO public.journal_lines ( ... ) VALUES ( ... );
END LOOP;

-- enforce double-entry rule before returning
IF v_total_debit_base <> v_total_credit_base OR v_total_debit_base <= 0 THEN
    RAISE EXCEPTION 'Unbalanced Journal Entry: Total Debits (%) != Total Credits (%)',
        v_total_debit_base, v_total_credit_base;
END IF;
RETURN v_entry_id;`}
      />
      <Callout type="tip" title="Client-side preview, server-side truth">
        <p>
          The web journal builder and mobile New Journal screen call <Code>validateJournalLines()</Code> from{' '}
          <Code>@nexledger/shared</Code> for instant feedback, but posting always goes through{' '}
          <Code>post_journal_entry</Code>. The same rules are enforced twice.
        </p>
      </Callout>

      <H2 id="create-entity">create_entity_with_default_coa</H2>
      <P>
        Self-serve onboarding in one atomic call. Any authenticated user with no membership can create an entity; the
        function inserts the entity, adds the caller as <Code>owner</Code>, and seeds eleven UAE chart-of-accounts
        records.
      </P>
      <Table
        columns={['Parameter', 'Default', 'Notes']}
        rows={[
          [<Code key="c">p_name</Code>, '—', 'Trading name, required'],
          [<Code key="c">p_base_currency</Code>, <Code key="d">&apos;AED&apos;</Code>, '3-letter currency used as reporting base'],
          [<Code key="c">p_trn_number</Code>, 'NULL', 'Optional UAE Tax Registration Number'],
          [<Code key="c">p_legal_name</Code>, 'NULL', 'Optional legal entity name'],
          [<Code key="c">p_country_code</Code>, <Code key="d">&apos;AE&apos;</Code>, '2-letter country code'],
          [<Code key="c">p_default_vat_rate</Code>, <Code key="d">5.00</Code>, 'Default VAT percentage stored on the entity'],
        ]}
      />
      <CodeBlock
        language="sql"
        filename="create_entity_with_default_coa (steps)"
        code={`-- 1. require an authenticated caller
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;

-- 2. insert entity with created_by = auth.uid()
INSERT INTO public.entities (name, legal_name, base_currency, trn_number, country_code, default_vat_rate, created_by)
VALUES (...) RETURNING id INTO v_entity_id;

-- 3. caller becomes owner
INSERT INTO public.entity_members (entity_id, user_id, role)
VALUES (v_entity_id, auth.uid(), 'owner');

-- 4. seed the default chart of accounts
INSERT INTO public.chart_of_accounts (entity_id, code, name, type, system_tag) VALUES
    (v_entity_id, '1010', 'Main Operating Bank Account', 'asset', 'CASH'),
    -- ... 10 more rows
RETURN v_entity_id;`}
      />
      <P>
        Web calls this through <Code>CreateEntityDialog</Code>; mobile through the <Code>CreateEntityScreen</Code>{' '}
        (both onboarding and Settings → Create entity). The returned UUID becomes the active entity after the auth
        context refreshes.
      </P>

      <H2 id="auto-post">auto_post_approved_expense trigger</H2>
      <P>
        Rather than trusting the client to post a journal when a manager approves a claim, a{' '}
        <Code>BEFORE UPDATE</Code> trigger on <Code>expense_claims</Code> performs the posting. It fires only when the
        row transitions to <Code>approved</Code> from another status and has no{' '}
        <Code>journal_entry_id</Code> yet, making it idempotent.
      </P>
      <Steps>
        <Step title="Claim status becomes approved">
          <p>
            Manager/FInance calls <Code>approveClaim</Code> which updates <Code>status = &apos;approved&apos;</Code>,{' '}
            <Code>reviewed_by</Code> and <Code>reviewed_at</Code> on the claim.
          </p>
        </Step>
        <Step title="Trigger resolves system accounts">
          <p>
            It looks up accounts tagged <Code>INPUT_VAT</Code> and <Code>STAFF_PAYABLE</Code> for the entity. Missing{' '}
            <Code>STAFF_PAYABLE</Code> raises an exception and blocks the approval.
          </p>
        </Step>
        <Step title="Base amounts are calculated">
          <p>
            <Code>gross_base = round(gross_amount × exchange_rate, 2)</Code>,{' '}
            <Code>vat_base = round(vat_amount × exchange_rate, 2)</Code>, and{' '}
            <Code>net_base = gross_base − vat_base</Code>.
          </p>
        </Step>
        <Step title="Journal header and lines are posted">
          <p>
            Entry number starts with <Code>EXP-YYYYMMDD-</Code>, reference type is <Code>EXPENSE_CLAIM</Code>, and three
            lines are inserted (two when VAT is zero):
          </p>
          <Table
            columns={['Line', 'Account', 'Debit (txn)', 'Credit (txn)', 'Base']}
            rows={[
              ['1', 'expense_account_id', 'gross − vat', '0', 'net_base'],
              ['2 (if VAT > 0)', 'INPUT_VAT account', 'vat', '0', 'vat_base'],
              ['3', 'STAFF_PAYABLE account', '0', 'gross', 'gross_base'],
            ]}
          />
        </Step>
        <Step title="Claim is linked back">
          <p>
            <Code>NEW.journal_entry_id</Code> is set to the new entry and <Code>NEW.reviewed_at</Code> defaults to now.
            Because the trigger is <Code>BEFORE UPDATE</Code>, returning <Code>NEW</Code> persists the link in the same
            statement.
          </p>
        </Step>
      </Steps>
      <CodeBlock
        language="sql"
        filename="auto_post_approved_expense (core condition)"
        code={`IF NEW.status = 'approved'
   AND OLD.status <> 'approved'
   AND NEW.journal_entry_id IS NULL THEN
    -- lookup INPUT_VAT and STAFF_PAYABLE system accounts
    -- insert journal_entries header with reference_type 'EXPENSE_CLAIM'
    -- Dr expense (net), Dr Input VAT (if > 0), Cr Staff Reimbursements Payable (gross)
    NEW.journal_entry_id := v_entry_id;
    NEW.reviewed_at := COALESCE(NEW.reviewed_at, NOW());
END IF;
RETURN NEW;`}
      />
      <Callout type="success" title="Why a trigger?">
        <p>
          Claim approval can happen from the web Approvals page or the mobile Approvals tab. Putting the journal
          creation in the database guarantees both paths produce an identical balanced entry, even if a future
          integration updates the status directly.
        </p>
      </Callout>

      <H2 id="other-triggers">Supporting triggers</H2>
      <Table
        columns={['Trigger', 'Table / event', 'Function', 'Purpose']}
        rows={[
          [
            <Code key="c">on_auth_user_created</Code>,
            'auth.users · AFTER INSERT',
            <Code key="f">handle_new_user()</Code>,
            'Creates the matching public.profiles row with full_name from user metadata',
          ],
          [
            <Code key="c">trg_audit_journal_entries</Code>,
            'journal_entries · AFTER INSERT/UPDATE',
            <Code key="f">log_audit_event()</Code>,
            'Snapshots journal changes into audit_logs',
          ],
          [
            <Code key="c">trg_audit_expense_claims</Code>,
            'expense_claims · AFTER INSERT/UPDATE',
            <Code key="f">log_audit_event()</Code>,
            'Snapshots claim changes into audit_logs',
          ],
          [
            <Code key="c">trg_auto_post_expense_claim</Code>,
            'expense_claims · BEFORE UPDATE',
            <Code key="f">auto_post_approved_expense()</Code>,
            'Posts the balanced journal and links it when a claim is approved',
          ],
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'See the trigger in the full product journey.', icon: FileText },
          { href: '/docs/accounting-engine', title: 'Accounting Engine', description: 'Shared functions that mirror these rules client-side.', icon: Layers },
          { href: '/docs/security', title: 'Security & RLS', description: 'How policies and definer functions cooperate.', icon: ShieldCheck },
          { href: '/docs/database', title: 'Database Schema', description: 'Columns read and written by these routines.', icon: Database },
        ]}
      />
    </>
  );
}

/* ============================== Accounting engine ========================= */

export function AccountingEnginePage() {
  return (
    <>
      <Lead>
        NexLedger uses real double-entry accounting. Every financial event becomes a journal entry with at least two
        lines whose debits equal credits in the entity&apos;s base currency. Reports are derived from posted entries,
        never edited directly, and multi-currency transactions are converted at posting time.
      </Lead>

      <H2 id="double-entry">Double-entry rules</H2>
      <List
        items={[
          <>
            A journal needs <strong className="text-slate-800">at least two lines</strong>; each line targets one
            account and is either a debit or a credit, never both.
          </>,
          <>
            In the database, <Code>chk_debit_or_credit</Code> enforces that exactly one of <Code>debit_amount</Code>{' '}
            and <Code>credit_amount</Code> is positive; both are constrained <Code>&gt;= 0</Code>.
          </>,
          <>
            Total debit base must equal total credit base (to the cent) and be greater than zero. Both the RPC and the
            shared validator enforce this.
          </>,
          <>
            Amounts are stored twice: in transaction currency (<Code>debit_amount</Code>, <Code>credit_amount</Code>)
            and in base currency (<Code>debit_base</Code>, <Code>credit_base</Code>).
          </>,
          <>
            Journals are created as <Code>posted</Code>; the schema also defines <Code>draft</Code> and{' '}
            <Code>void</Code> statuses, though the UI currently only posts live entries.
          </>,
        ]}
      />
      <CodeBlock
        language="ts"
        filename="packages/shared/src/accounting.ts"
        code={`export function validateJournalLines(lines: JournalLineInput[], exchangeRate: number): BalanceCheck {
  const rate = Number(exchangeRate) > 0 ? Number(exchangeRate) : 1;
  const totalDebitBase = round2(lines.reduce((s, l) => s + round2((Number(l.debit_amount) || 0) * rate), 0));
  const totalCreditBase = round2(lines.reduce((s, l) => s + round2((Number(l.credit_amount) || 0) * rate), 0));

  if (lines.length < 2) {
    return { ..., error: 'A double-entry journal must contain at least 2 lines.' };
  }
  if (lines.some((l) =>
    !l.account_id ||
    Number(l.debit_amount) < 0 ||
    Number(l.credit_amount) < 0 ||
    (Number(l.debit_amount) > 0) === (Number(l.credit_amount) > 0)
  )) {
    return { ..., error: 'Each line needs an account and either a debit or a credit amount (not both).' };
  }
  if (totalDebitBase !== totalCreditBase || totalDebitBase <= 0) {
    return { ..., error: \`Unbalanced Journal Entry: Total Debits (\${totalDebitBase.toFixed(2)}) ≠ Total Credits (\${totalCreditBase.toFixed(2)}).\` };
  }
  return { totalDebit, totalCredit, totalDebitBase, totalCreditBase, balanced: true };
}`}
      />

      <H2 id="coa">Default UAE chart of accounts</H2>
      <P>
        <Code>create_entity_with_default_coa()</Code> and the shared <Code>DEFAULT_COA</Code> constant define the same
        eleven accounts. <Code>system_tag</Code> lets routines find special accounts (VAT, staff payable, etc.) without
        hard-coding UUIDs.
      </P>
      <Table
        columns={['Code', 'Account', 'Type', 'System tag', 'Used by']}
        rows={[
          ['1010', 'Main Operating Bank Account', 'asset', <Code key="c">CASH</Code>, 'Bank / liquidity'],
          ['1020', 'Accounts Receivable', 'asset', <Code key="c">AR</Code>, 'Client invoices'],
          ['1050', 'Input VAT Recoverable (5%)', 'asset', <Code key="c">INPUT_VAT</Code>, 'Claim trigger, VAT summary'],
          ['2010', 'Staff Reimbursements Payable', 'liability', <Code key="c">STAFF_PAYABLE</Code>, 'Claim trigger credit line'],
          ['2020', 'Accounts Payable', 'liability', <Code key="c">AP</Code>, 'Supplier bills'],
          ['2050', 'Output VAT Payable (5%)', 'liability', <Code key="c">OUTPUT_VAT</Code>, 'VAT summary'],
          ['3010', 'Owner Equity / Retained Earnings', 'equity', <Code key="c">EQUITY</Code>, 'Capital contributions'],
          ['4010', 'Client Campaign &amp; Project Revenue', 'revenue', <Code key="c">REVENUE</Code>, 'P&amp;L revenue'],
          ['5010', 'Field Staff Wages &amp; Promoter Fees', 'expense', <Code key="c">WAGES_EXPENSE</Code>, 'P&amp;L expense'],
          ['5020', 'Travel, Fuel &amp; Transport Expense', 'expense', <Code key="c">TRAVEL_EXPENSE</Code>, 'P&amp;L expense'],
          ['5030', 'Event Supplies &amp; Activation Materials', 'expense', <Code key="c">SUPPLIES_EXPENSE</Code>, 'P&amp;L expense'],
        ]}
      />
      <Callout type="note" title="System tags">
        <p>
          <Code>INPUT_VAT</Code>, <Code>OUTPUT_VAT</Code> and <Code>STAFF_PAYABLE</Code> are required for automated
          posting and VAT reporting. Finance admins can add more accounts with arbitrary codes, but new entities
          always arrive with the full default set.
        </p>
      </Callout>

      <H2 id="multi-currency">Multi-currency conversion</H2>
      <P>
        Each entity has a <Code>base_currency</Code> (for example AED for Pulse, USD for NexLedger Consulting). Claims
        and journals capture a transaction currency, an exchange rate and amounts in that currency. At posting time
        each line is converted with <Code>ROUND(amount × exchange_rate, 2)</Code> and stored in the{' '}
        <Code>*_base</Code> columns; every report aggregates base amounts.
      </P>
      <Table
        columns={['Code', 'Currency', 'Indicative units per 1 AED']}
        rows={[
          ['AED', 'UAE Dirham', '1'],
          ['USD', 'US Dollar', '0.2723'],
          ['EUR', 'Euro', '0.2508'],
          ['GBP', 'British Pound', '0.2137'],
          ['SAR', 'Saudi Riyal', '1.0208'],
          ['INR', 'Indian Rupee', '22.84'],
        ]}
      />
      <P>
        Forms prefill an indicative rate using <Code>indicativeRate(from, base)</Code> from{' '}
        <Code>@nexledger/shared</Code>, which derives cross rates from the table above (
        <Code>base.perAed / from.perAed</Code>). Users can always override the rate before posting; the stored{' '}
        <Code>exchange_rate</Code> is what matters for the journal.
      </P>
      <CodeBlock
        language="ts"
        filename="packages/shared/src/currency.ts"
        code={`export function indicativeRate(from: string, base: string): number {
  if (from === base) return 1;
  const f = CURRENCIES.find((c) => c.code === from);
  const b = CURRENCIES.find((c) => c.code === base);
  if (!f || !b) return 1;
  return round6(b.perAed / f.perAed); // 1 from = b.perAed / f.perAed base
}

export function formatMoney(amount, currency = 'AED', opts = {}): string {
  // Intl.NumberFormat with optional compact notation; returns e.g. "AED 12,480.00"
}`}
      />

      <H2 id="claim-journal">Claim journal construction</H2>
      <P>
        <Code>buildClaimJournalLines(claim, accounts)</Code> mirrors the auto-post trigger so both apps can show a live
        preview of the journal that approving a claim will create. For a AED 105.00 gross expense with AED 5.00 VAT in
        an AED entity (rate 1):
      </P>
      <Table
        columns={['Account', 'Description', 'Debit (base)', 'Credit (base)']}
        rows={[
          [<span key="a">5020 · Travel, Fuel &amp; Transport</span>, 'Taxi to activation site', 'AED 100.00', '—'],
          [<span key="a">1050 · Input VAT Recoverable</span>, 'Input VAT on Taxi to activation site', 'AED 5.00', '—'],
          [<span key="a">2010 · Staff Reimbursements Payable</span>, 'Payable to staff for Taxi to activation site', '—', 'AED 105.00'],
          [<strong key="t" className="text-slate-900">Totals</strong>, '', <strong key="d" className="text-slate-900">AED 105.00</strong>, <strong key="c" className="text-slate-900">AED 105.00</strong>],
        ]}
      />
      <CodeBlock
        language="ts"
        filename="packages/shared/src/accounting.ts"
        code={`export function buildClaimJournalLines(claim: ClaimLike, accounts: Account[]): JournalLineInput[] {
  const inputVat = accounts.find((a) => a.system_tag === 'INPUT_VAT');
  const staffPayable = accounts.find((a) => a.system_tag === 'STAFF_PAYABLE');
  const gross = round2(claim.gross_amount);
  const vat = round2(Math.min(claim.vat_amount, claim.gross_amount));
  const net = round2(gross - vat);

  const lines: JournalLineInput[] = [
    { account_id: claim.expense_account_id, description: claim.title,
      debit_amount: net, credit_amount: 0, vat_amount: 0 },
  ];
  if (vat > 0 && inputVat) {
    lines.push({ account_id: inputVat.id, description: \`Input VAT on \${claim.title}\`,
      debit_amount: vat, credit_amount: 0, vat_amount: vat });
  }
  if (staffPayable) {
    lines.push({ account_id: staffPayable.id, description: \`Payable to staff for \${claim.title}\`,
      debit_amount: 0, credit_amount: vat > 0 && inputVat ? gross : net, vat_amount: 0 });
  }
  return lines;
}`}
      />

      <H2 id="views">Reporting views</H2>
      <Table
        minWidthClass="min-w-[760px]"
        columns={['View', 'What it returns', 'Key formulas']}
        rows={[
          [
            <Code key="c">view_trial_balance</Code>,
            'One row per account with total debit, credit and net balance, only for posted entries',
            'total_debit = Σ debit_base; total_credit = Σ credit_base; net_balance = total_debit − total_credit',
          ],
          [
            <Code key="c">view_profit_and_loss</Code>,
            'Monthly revenue and expense amounts per account',
            'Revenue = credit_base − debit_base; Expense = debit_base − credit_base; grouped by month start and account',
          ],
          [
            <Code key="c">view_vat_summary</Code>,
            'Monthly output VAT payable, input VAT recoverable and net VAT due',
            'Output = Σ(credit−debit) on OUTPUT_VAT; Input = Σ(debit−credit) on INPUT_VAT; net = output − input',
          ],
          [
            <Code key="c">view_balance_sheet</Code>,
            'Asset, liability and equity balances derived from view_trial_balance',
            'Assets = net_balance; Liabilities &amp; Equity = −net_balance; current-period earnings added in the app',
          ],
        ]}
      />
      <P>
        All four views are created with <Code>WITH (security_invoker = true)</Code>, so RLS on the underlying tables is
        applied as the querying user. In practice this means only users who can read journal entries/lines receive
        data: owner, finance_admin and project_manager.
      </P>
      <P>
        The shared accounting module also includes pure TypeScript implementations —{' '}
        <Code>computeTrialBalance</Code>, <Code>computeProfitAndLoss</Code>, <Code>computeVatSummary</Code> and{' '}
        <Code>computeBalanceSheet</Code> — used by clients for calculations such as adding{' '}
        <strong>Current Period Earnings</strong> to equity and checking{' '}
        <Code>Assets = Liabilities + Equity</Code> on the Balance Sheet.
      </P>

      <H3 id="balance-sheet-equation">The balance sheet equation</H3>
      <P>
        <Code>computeBalanceSheet(trialBalance)</Code> aggregates by account type. Revenue and expense net balances
        are collapsed into &ldquo;Current Period Earnings&rdquo; and added to equity, so the statement balances when
        the ledger does:
      </P>
      <CodeBlock
        language="text"
        filename="balance sheet identity"
        code={`Assets              = Σ net_balance(asset)
Liabilities         = Σ −net_balance(liability)
Equity accounts     = Σ −net_balance(equity)
Current earnings    = Σ −net_balance(revenue) − Σ net_balance(expense)
Total equity        = Equity accounts + Current earnings
balanced            = |Total assets − (Liabilities + Total equity)| < 0.01`}
      />

      <H2 id="reports-ui">How reports surface in the apps</H2>
      <Table
        columns={['Report', 'Web', 'Mobile', 'Export']}
        rows={[
          ['Trial Balance', 'Reports → Trial Balance tab', 'Reports → Trial Balance', 'CSV (web)'],
          ['Profit &amp; Loss', 'Reports → P&L with period filter and revenue/expense charts', 'Reports → P&amp;L with period picker and charts', 'CSV (web)'],
          ['Balance Sheet', 'Reports → Balance Sheet with balanced check badge', 'Reports → Balance Sheet', 'CSV (web)'],
          ['VAT Summary', 'Reports → VAT Return Summary with monthly chart and table', 'Reports → VAT', 'CSV (web)'],
          ['Dashboard KPIs', 'Manager dashboard cards, charts and VAT position', 'Role-aware dashboard cards and charts', '—'],
        ]}
      />

      <ScreenshotGallery
        className="sm:grid-cols-1"
        items={[
          {
            src: '/assets/webScreens/financialReportScreen.png',
            alt: 'NexLedger web financial reports screen showing tabs and charts',
            title: 'Web financial reports',
            caption: 'Trial Balance, P&L, Balance Sheet and VAT Return Summary share one reports workspace with CSV export.',
          },
        ]}
      />
      <ScreenshotGallery
        variant="mobile"
        items={[
          {
            src: '/assets/mobileScreens/financialReportScreen.png',
            alt: 'NexLedger mobile financial report screen',
            title: 'Mobile reports',
            caption: 'The same reporting views with period selection and compact charts.',
          },
          {
            src: '/assets/mobileScreens/chartOfAccountScreen.png',
            alt: 'NexLedger mobile chart of accounts screen',
            title: 'Chart of accounts',
            caption: 'Accounts grouped by type with live balances from view_trial_balance.',
          },
        ]}
      />

      <ContinueReading
        links={[
          { href: '/docs/flows/reporting', title: 'Reporting & VAT Flow', description: 'Follow a journal entry into every report.', icon: FileText },
          { href: '/docs/database', title: 'Database Schema', description: 'See the journal tables behind the views.', icon: Database },
          { href: '/docs/shared-package', title: 'Shared Package', description: 'All accounting exports in one reference.', icon: Layers },
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'How posting and auto-posting are implemented.', icon: Zap },
        ]}
      />
    </>
  );
}
