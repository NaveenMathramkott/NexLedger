import type { ReactNode } from 'react';
import { Database, KeyRound, Layers, ShieldCheck } from 'lucide-react';
import { CodeBlock } from '@/components/docs/code-block';
import { ErdDiagram } from '@/components/docs/diagrams';
import {
  Callout,
  Code,
  ContinueReading,
  H2,
  H3,
  InlineLink,
  Lead,
  List,
  P,
  Table,
} from '@/components/docs/prose';

function SchemaTable({
  name,
  note,
  columns,
}: {
  name: string;
  note: string;
  columns: Array<[ReactNode, string, ReactNode]>;
}) {
  return (
    <div className="my-6">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <code className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[12.5px] font-semibold text-teal-800">
          public.{name}
        </code>
        <span className="text-[12.5px] text-slate-500">{note}</span>
      </div>
      <Table
        minWidthClass="min-w-[620px]"
        columns={['Column', 'Type', 'Notes']}
        rows={columns.map(([col, type, notes]) => [<Code key="c">{col}</Code>, <code key="t" className="font-mono text-[11.5px] text-slate-500">{type}</code>, notes])}
      />
    </div>
  );
}

export function DatabasePage() {
  return (
    <>
      <Lead>
        The Supabase database is defined by five ordered SQL migrations. It models multi-tenant identity, a
        double-entry general ledger, projects, workforce shifts, expense claims and an immutable audit log. All
        money columns use <Code>NUMERIC</Code> (never floating point) and every tenant-owned row carries an{' '}
        <Code>entity_id</Code>.
      </Lead>

      <H2 id="enums">Enum types</H2>
      <Table
        columns={['Enum', 'Values', 'Used by']}
        rows={[
          [<Code key="c">public.entity_role</Code>, <Code key="v">owner · finance_admin · project_manager · field_staff</Code>, 'entity_members.role, RBAC helpers and RPC role checks'],
          [<Code key="c">public.account_type</Code>, <Code key="v">asset · liability · equity · revenue · expense</Code>, 'chart_of_accounts.type and report classification'],
          [<Code key="c">public.journal_status</Code>, <Code key="v">draft · posted · void</Code>, 'journal_entries.status (views filter on posted)'],
          [<Code key="c">public.claim_status</Code>, <Code key="v">draft · submitted · approved · rejected · paid</Code>, 'expense_claims.status'],
          [<Code key="c">public.shift_status</Code>, <Code key="v">scheduled · checked_in · completed · cancelled</Code>, 'workforce_shifts.status'],
        ]}
      />

      <H2 id="erd">Entity-relationship overview</H2>
      <ErdDiagram />
      <P>
        The diagram groups tables into identity/tenancy, accounting core and operations. Every operational table hangs
        off <Code>entities</Code>, which is the tenant boundary for RLS, reporting and the entity switcher.
      </P>

      <H2 id="tables">Table reference</H2>

      <H3 id="identity-tables">Identity and tenancy</H3>
      <SchemaTable
        name="profiles"
        note="1:1 with auth.users; created automatically on sign-up"
        columns={[
          [<span key="c"><Code>id</Code></span>, 'uuid PK', 'References auth.users(id) ON DELETE CASCADE'],
          ['full_name', 'text NOT NULL', 'From raw_user_meta_data.full_name, fallback to email local part'],
          ['email', 'text UNIQUE NOT NULL', 'Mirrors auth.users.email'],
          ['phone / avatar_url', 'text', 'Optional contact details'],
          ['created_at / updated_at', 'timestamptz', 'Defaults to NOW()'],
        ]}
      />
      <SchemaTable
        name="entities"
        note="A company / tenant — the unit of currency, VAT, ledger and team"
        columns={[
          ['id', 'uuid PK', 'gen_random_uuid()'],
          ['name / legal_name / trn_number', 'text', 'TRN is the UAE 15-digit tax registration number'],
          ['base_currency', "char(3) NOT NULL DEFAULT 'AED'", 'Reporting currency for the ledger'],
          ['country_code', "char(2) NOT NULL DEFAULT 'AE'", 'Country of operation'],
          ['default_vat_rate', 'numeric(5,2) DEFAULT 5.00', 'Default VAT percentage (UAE 5%)'],
          ['created_by', 'uuid FK → profiles.id', 'Creator; also lets a new entity be visible before membership insert'],
          ['created_at', 'timestamptz', 'Creation timestamp'],
        ]}
      />
      <SchemaTable
        name="entity_members"
        note="Join table mapping users to entities with a role (unique per entity + user)"
        columns={[
          ['id', 'uuid PK', 'Also returned as member_id in AuthContext memberships'],
          ['entity_id', 'uuid FK → entities.id', 'ON DELETE CASCADE'],
          ['user_id', 'uuid FK → profiles.id', 'ON DELETE CASCADE'],
          ['role', 'entity_role NOT NULL DEFAULT field_staff', 'owner / finance_admin / project_manager / field_staff'],
          ['is_active', 'boolean NOT NULL DEFAULT true', 'Inactive members lose RLS access'],
          ['joined_at', 'timestamptz', 'Used to order memberships'],
          ['(entity_id, user_id)', 'UNIQUE', 'One membership row per user per entity'],
        ]}
      />

      <H3 id="accounting-tables">Accounting core</H3>
      <SchemaTable
        name="chart_of_accounts"
        note="Per-entity chart of accounts; unique account code per entity"
        columns={[
          ['id', 'uuid PK', 'Referenced by journal_lines and expense_claims'],
          ['entity_id', 'uuid FK → entities.id', 'Tenant scope'],
          ['code', 'varchar(20) NOT NULL', 'e.g. 1010, 1050, 5010; UNIQUE(entity_id, code)'],
          ['name', 'text NOT NULL', 'Display name'],
          ['type', 'account_type NOT NULL', 'asset / liability / equity / revenue / expense'],
          ['system_tag', 'varchar(50)', 'CASH, AR, INPUT_VAT, STAFF_PAYABLE, AP, OUTPUT_VAT, EQUITY, REVENUE, WAGES_EXPENSE, TRAVEL_EXPENSE, SUPPLIES_EXPENSE'],
          ['is_active / created_at', 'boolean / timestamptz', 'Soft active flag and timestamp'],
        ]}
      />
      <SchemaTable
        name="journal_entries"
        note="Journal header — always posted atomically with its lines"
        columns={[
          ['id', 'uuid PK', 'Returned by post_journal_entry'],
          ['entity_id', 'uuid FK → entities.id', 'UNIQUE(entity_id, entry_number)'],
          ['entry_number', 'text NOT NULL', 'JE-YYYYMMDD-XXXXXX for manual, EXP-YYYYMMDD-XXXXXX for claim trigger'],
          ['entry_date', 'date NOT NULL DEFAULT CURRENT_DATE', 'Drives reporting period bucketing'],
          ['description', 'text NOT NULL', 'Header narration'],
          ['reference_type / reference_id', 'text / uuid', 'MANUAL, EXPENSE_CLAIM, INVOICE, … plus optional source row id'],
          ['currency / exchange_rate', 'char(3) / numeric(12,6)', 'Transaction currency and rate to base; rate must be > 0'],
          ['status', 'journal_status DEFAULT posted', 'Views only aggregate posted entries'],
          ['created_by / created_at', 'uuid FK → profiles.id / timestamptz', 'Poster (auth.uid() for RPC, reviewer for claims)'],
        ]}
      />
      <SchemaTable
        name="journal_lines"
        note="Debit/credit lines in both transaction and base currency"
        columns={[
          ['id', 'uuid PK', 'Line identifier'],
          ['journal_entry_id', 'uuid FK → journal_entries.id', 'ON DELETE CASCADE'],
          ['entity_id', 'uuid FK → entities.id', 'Denormalised tenant scope for fast RLS and views'],
          ['account_id', 'uuid FK → chart_of_accounts.id', 'ON DELETE RESTRICT — accounts with lines cannot be removed'],
          ['description', 'text', 'Line narration'],
          ['debit_amount / credit_amount', 'numeric(14,2) DEFAULT 0', 'Transaction currency; CHECK >= 0 and exactly one side positive'],
          ['debit_base / credit_base', 'numeric(14,2) DEFAULT 0', 'Base currency after exchange rate'],
          ['vat_amount_base', 'numeric(14,2) DEFAULT 0', 'VAT portion in base currency (claims trigger sets this on Input VAT lines)'],
        ]}
      />
      <SchemaTable
        name="audit_logs"
        note="Append-only change history written by trigger"
        columns={[
          ['id', 'uuid PK', 'Event id'],
          ['entity_id', 'uuid NOT NULL', 'Tenant scope (no FK to keep history if an entity is removed)'],
          ['actor_id', 'uuid FK → profiles.id', 'auth.uid() at event time'],
          ['table_name / record_id', 'text / uuid', 'Which record changed'],
          ['action', 'text', "INSERT, UPDATE or DELETE (TG_OP)"],
          ['old_data / new_data', 'jsonb', 'Row snapshots (old only on UPDATE/DELETE, new only on INSERT/UPDATE)'],
          ['created_at', 'timestamptz', 'Event time; indexed with entity_id DESC'],
        ]}
      />

      <H3 id="operations-tables">Operations</H3>
      <SchemaTable
        name="projects"
        note="Client campaigns / projects used for budgets, shifts and claim linkage"
        columns={[
          ['id', 'uuid PK', 'Project id'],
          ['entity_id', 'uuid FK → entities.id', 'Tenant scope'],
          ['name / client_name', 'text NOT NULL', 'Project and client labels'],
          ['location_name / latitude / longitude', 'text / double precision', 'Optional map location for field teams'],
          ['budget_amount', 'numeric(14,2) DEFAULT 0', 'Compared against approved + paid claims in the UI'],
          ['is_active / created_at', 'boolean / timestamptz', 'Active flag and timestamp'],
        ]}
      />
      <SchemaTable
        name="workforce_shifts"
        note="Scheduled shifts with GPS clock-in/out and field sales reporting"
        columns={[
          ['id', 'uuid PK', 'Shift id'],
          ['entity_id / project_id / staff_id', 'uuid FKs', 'Project and staff are cascade-deleted with entity/project/profile'],
          ['shift_date', 'date NOT NULL', 'Day of the shift'],
          ['start_time / end_time', 'timestamptz NOT NULL', 'Scheduled window (tz-aware)'],
          ['status', 'shift_status DEFAULT scheduled', 'scheduled → checked_in → completed (or cancelled)'],
          ['clock_in_at / clock_in_lat / clock_in_lng', 'timestamptz / double precision', 'Set by staff clock-in with device GPS'],
          ['clock_out_at / clock_out_lat / clock_out_lng', 'timestamptz / double precision', 'Set by staff clock-out with device GPS'],
          ['sales_reported / field_notes', 'numeric(14,2) / text', 'Optional field reporting captured on completion'],
          ['created_at', 'timestamptz', 'Creation timestamp'],
        ]}
      />
      <SchemaTable
        name="expense_claims"
        note="Staff reimbursement requests; approval auto-posts a journal"
        columns={[
          ['id', 'uuid PK', 'Claim id'],
          ['entity_id / project_id', 'uuid FKs', 'Project optional (ON DELETE SET NULL)'],
          ['submitted_by', 'uuid FK → profiles.id', 'Must equal auth.uid() on insert per RLS'],
          ['expense_account_id', 'uuid FK → chart_of_accounts.id', 'Expense account to debit (net)'],
          ['title / merchant_name', 'text', 'What was bought and where'],
          ['expense_date', 'date NOT NULL', 'Date shown on the receipt'],
          ['currency / exchange_rate', 'char(3) / numeric(12,6)', 'Transaction currency and rate to entity base'],
          ['gross_amount / vat_amount', 'numeric(14,2)', 'gross > 0; vat >= 0 (gross includes VAT)'],
          ['net_amount', 'numeric GENERATED ALWAYS AS (gross_amount - vat_amount) STORED', 'Derived net expense'],
          ['receipt_path', 'text', 'Object path in private receipts bucket (not a public URL)'],
          ['status', 'claim_status DEFAULT submitted', 'draft, submitted, approved, rejected, paid'],
          ['reviewed_by / reviewed_at', 'uuid FK → profiles.id / timestamptz', 'Set by reviewer or trigger'],
          ['rejection_reason', 'text', 'Required for rejected claims'],
          ['journal_entry_id', 'uuid FK → journal_entries.id', 'Set by the auto-post trigger on approval'],
          ['created_at', 'timestamptz', 'Submission time'],
        ]}
      />

      <H2 id="relationships">Relationships and delete behaviour</H2>
      <List
        items={[
          <>
            <Code>entities</Code> is the tenant root: <Code>entity_members</Code>, <Code>chart_of_accounts</Code>,{' '}
            <Code>journal_entries</Code>, <Code>projects</Code>, <Code>workforce_shifts</Code> and{' '}
            <Code>expense_claims</Code> all cascade on entity deletion.
          </>,
          <>
            <Code>journal_lines</Code> cascade with their <Code>journal_entries</Code> header, while{' '}
            <Code>account_id</Code> is <Code>ON DELETE RESTRICT</Code> to protect posted ledger history.
          </>,
          <>
            <Code>expense_claims.project_id</Code> is <Code>SET NULL</Code> if a project is removed; claims survive.
          </>,
          <>
            <Code>expense_claims.journal_entry_id</Code> and <Code>reviewed_by</Code> link a claim to the posted
            journal and the reviewer profile.
          </>,
          <>
            <Code>profiles.id</Code> references <Code>auth.users.id</Code>; operational rows reference{' '}
            <Code>profiles.id</Code>.
          </>,
        ]}
      />

      <H2 id="indexes">Indexes and constraints</H2>
      <Table
        columns={['Object', 'Type', 'Purpose']}
        rows={[
          [<Code key="c">idx_entity_members_user / _entity</Code>, 'index', 'Fast membership checks for RLS helpers and auth context loading'],
          [<Code key="c">idx_coa_entity</Code>, 'index', 'List chart of accounts per entity'],
          [<Code key="c">idx_je_entity_date</Code>, 'index', 'Ledger listing and date filtering per entity'],
          [<Code key="c">idx_jl_entry / _account / _entity</Code>, 'indexes', 'Join lines to entries and aggregate reporting views efficiently'],
          [<Code key="c">idx_shifts_staff / _entity</Code>, 'indexes', 'Staff shift lists by date and entity-wide schedules'],
          [<Code key="c">idx_claims_entity_status / _user</Code>, 'indexes', 'Approval queues, status filters and “my claims”'],
          [<Code key="c">idx_audit_entity</Code>, 'index', '(entity_id, created_at DESC) for the audit trail feed'],
          [<Code key="c">chk_debit_or_credit</Code>, 'check', 'A line is either a debit or a credit, never both'],
          [<Code key="c">UNIQUE(entity_id, entry_number)</Code>, 'unique', 'Human-readable journal number unique within an entity'],
          [<Code key="c">UNIQUE(entity_id, code)</Code>, 'unique', 'Account code unique within an entity'],
        ]}
      />

      <H2 id="migrations">Migration order</H2>
      <Table
        columns={['#', 'File', 'Contents']}
        rows={[
          ['1', <Code key="f">schema.sql</Code>, 'Enums, all ten tables, indexes, handle_new_user trigger and log_audit_event function'],
          ['2', <Code key="f">rls.sql</Code>, 'is_entity_member / has_entity_role and all RLS policies'],
          ['3', <Code key="f">rpc_triggers.sql</Code>, 'post_journal_entry, create_entity_with_default_coa, auto_post_approved_expense trigger'],
          ['4', <Code key="f">views.sql</Code>, 'view_trial_balance, view_profit_and_loss, view_vat_summary, view_balance_sheet'],
          ['5', <Code key="f">storage_realtime.sql</Code>, 'receipts bucket, storage policies, Realtime publication, grants'],
        ]}
      />
      <CodeBlock
        language="sql"
        filename="schema excerpt — generated columns and guards"
        code={`net_amount NUMERIC(14, 2) GENERATED ALWAYS AS (gross_amount - vat_amount) STORED,
CONSTRAINT chk_debit_or_credit CHECK (
    (debit_amount > 0 AND credit_amount = 0) OR
    (credit_amount > 0 AND debit_amount = 0)
)

-- RLS insert policy stops self-approval on claims
CREATE POLICY "Members can submit expense claims" ON public.expense_claims FOR INSERT
WITH CHECK (
    public.is_entity_member(entity_id)
    AND submitted_by = auth.uid()
    AND status IN ('draft', 'submitted')
);`}
      />

      <H2 id="seed">Seed data</H2>
      <P>
        <Code>seed.sql</Code> loads a realistic demo dataset for exploring both roles and both entities. It is intended
        for local and staging projects only.
      </P>
      <Table
        columns={['Data', 'What the seed creates']}
        rows={[
          ['Auth users + profiles', 'Aisha (owner both), Omar (PM Pulse / Finance Admin Consulting), Priya and Daniel (field staff, Pulse) — password Demo@1234'],
          ['Entities', 'Pulse Event Activations (AED, TRN set, 5% VAT) and NexLedger Consulting (USD base)'],
          ['Memberships', 'Role assignments above via entity_members'],
          ['Chart of accounts', 'Eleven default accounts per entity matching DEFAULT_COA'],
          ['Projects', 'Campaign / activation projects with client, location, GPS coordinates and budgets (e.g. Q4 Finance Transformation Retainer)'],
          ['Journal entries', 'Opening bank / owner capital entries and operational journals for both entities'],
          ['Shifts & claims', 'Scheduled / completed shifts with notes and sales, plus submitted / approved / paid / rejected claims'],
          ['Audit logs', 'Generated by triggers as seed rows are inserted / updated'],
        ]}
      />
      <Callout type="warning" title="Known seed caveats">
        <List
          items={[
            <>
              Seeded claims reference <Code>receipt_path</Code> values but the seed does not upload binary receipt files.
              Those previews show &ldquo;Receipt unavailable&rdquo; until a new claim uploads a receipt.
            </>,
            <>
              The seed inserts directly into <Code>auth.users</Code> with a known password. Do not run it on production.
            </>,
            <>
              Seed journals and claims are intentionally dated around the demo period; reports reflect whatever months
              exist in the data.
            </>,
          ]}
        />
      </Callout>

      <ContinueReading
        links={[
          { href: '/docs/security', title: 'Security & RLS', description: 'Policies that protect every table on this page.', icon: ShieldCheck },
          { href: '/docs/rpc-functions', title: 'RPCs & Triggers', description: 'Functions that write these tables atomically.', icon: Database },
          { href: '/docs/accounting-engine', title: 'Accounting Engine', description: 'How rows become Trial Balance, P&L and VAT.', icon: Layers },
          { href: '/docs/flows/expense-to-ledger', title: 'Expense-to-Ledger Flow', description: 'Follow a claim across expense_claims and journal tables.', icon: KeyRound },
        ]}
      />
    </>
  );
}
