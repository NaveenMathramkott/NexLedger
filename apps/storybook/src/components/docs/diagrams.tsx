import type { ReactNode } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Banknote,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Globe,
  HardDrive,
  Inbox,
  KeyRound,
  Layers,
  Monitor,
  Package,
  Radio,
  ReceiptText,
  RefreshCw,
  Server,
  ShieldCheck,
  Sigma,
  Smartphone,
  Table2,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ------------------------------ Shared chrome ----------------------------- */

export function DiagramFrame({
  eyebrow = 'Diagram',
  title,
  children,
  className,
}: {
  eyebrow?: string;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn('my-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,27,45,0.05)]', className)}>
      {title ? (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-600/15 bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-teal-700">
            <Layers className="size-3" />
            {eyebrow}
          </span>
          <span className="text-[13px] font-semibold tracking-tight text-slate-800">{title}</span>
        </div>
      ) : null}
      <div className="bg-dots overflow-x-auto bg-slate-50/60 p-4 sm:p-6">{children}</div>
    </figure>
  );
}

function ArchNode({
  icon: Icon,
  title,
  subtitle,
  items,
  tone = 'teal',
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  items?: string[];
  tone?: 'teal' | 'emerald' | 'navy' | 'amber' | 'sky' | 'violet' | 'rose';
}) {
  const tones = {
    teal: 'border-teal-200/80 bg-white [&_.icon]:bg-teal-50 [&_.icon]:text-teal-700 [&_.icon]:ring-teal-600/10',
    emerald: 'border-emerald-200/80 bg-white [&_.icon]:bg-emerald-50 [&_.icon]:text-emerald-700 [&_.icon]:ring-emerald-600/10',
    navy: 'border-slate-700 bg-[#0d2430] text-white [&_.icon]:bg-white/10 [&_.icon]:text-teal-300 [&_.icon]:ring-white/10 [&_.sub]:text-slate-400 [&_.item]:border-white/10 [&_.item]:bg-white/5 [&_.item]:text-slate-200 [&_.title]:text-white',
    amber: 'border-amber-200/80 bg-white [&_.icon]:bg-amber-50 [&_.icon]:text-amber-700 [&_.icon]:ring-amber-600/10',
    sky: 'border-sky-200/80 bg-white [&_.icon]:bg-sky-50 [&_.icon]:text-sky-700 [&_.icon]:ring-sky-600/10',
    violet: 'border-violet-200/80 bg-white [&_.icon]:bg-violet-50 [&_.icon]:text-violet-700 [&_.icon]:ring-violet-600/10',
    rose: 'border-rose-200/80 bg-white [&_.icon]:bg-rose-50 [&_.icon]:text-rose-700 [&_.icon]:ring-rose-600/10',
  } as const;
  return (
    <div className={cn('min-w-0 rounded-xl border p-3.5 shadow-[0_1px_2px_rgba(15,27,45,0.04)]', tones[tone])}>
      <div className="flex items-start gap-2.5">
        <span className="icon flex size-8 shrink-0 items-center justify-center rounded-lg ring-1">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="title text-[13px] font-semibold leading-tight tracking-tight text-slate-900">{title}</p>
          {subtitle ? <p className="sub mt-0.5 font-mono text-[10.5px] leading-snug text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {items?.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className="item rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600"
            >
              {item}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Connector({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center py-1.5" aria-hidden="true">
      <span className="h-3 w-px bg-slate-300" />
      <ArrowDown className="size-3.5 text-teal-600" />
      {label ? (
        <span className="mt-0.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-500 shadow-sm">
          {label}
        </span>
      ) : null}
      <span className="h-2.5 w-px bg-slate-300" />
    </div>
  );
}

function StageLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
      <span className="h-px w-4 bg-slate-300" />
      {children}
    </div>
  );
}

/* --------------------------- Full architecture --------------------------- */

export function ArchitectureDiagram() {
  return (
    <DiagramFrame eyebrow="System map" title="Clients → shared domain → Supabase → PostgreSQL">
      <div className="min-w-[600px]">
        <StageLabel>Clients</StageLabel>
        <div className="grid grid-cols-2 gap-3">
          <ArchNode
            icon={Monitor}
            title="Web Portal"
            subtitle="apps/web · Next.js 16 App Router"
            items={['React 19', 'Tailwind v4', 'Radix UI', 'TanStack Query', 'Recharts']}
          />
          <ArchNode
            icon={Smartphone}
            title="Mobile App"
            subtitle="apps/mobile · Expo SDK 58"
            items={['React Native 0.88', 'React Navigation 7', 'Feather icons', 'expo-image-picker', 'expo-location']}
          />
        </div>
        <p className="mt-2.5 text-center font-mono text-[10.5px] text-slate-400">
          React Query caches · AppProvider session & entity context · Realtime invalidation
        </p>

        <Connector label="imports" />

        <StageLabel>Shared workspace package</StageLabel>
        <ArchNode
          icon={Package}
          title="@nexledger/shared — packages/shared/src"
          subtitle="Transpiled at source level by Next.js · bundled by Metro"
          tone="navy"
          items={['Domain types', 'RBAC can(role, permission)', 'Zod form schemas', 'Currency helpers', 'Accounting engine', 'Default COA']}
        />

        <Connector label="api.* / Backend interface" />

        <StageLabel>Supabase platform</StageLabel>
        <div className="grid grid-cols-5 gap-2.5">
          <ArchNode icon={KeyRound} title="Auth" subtitle="JWT session" tone="emerald" />
          <ArchNode icon={Table2} title="PostgREST" subtitle="RLS on every row" tone="teal" />
          <ArchNode icon={Zap} title="RPCs" subtitle="SECURITY DEFINER" tone="amber" />
          <ArchNode icon={HardDrive} title="Storage" subtitle="private receipts" tone="sky" />
          <ArchNode icon={Radio} title="Realtime" subtitle="postgres_changes" tone="violet" />
        </div>

        <Connector label="SQL · auth.uid() identity" />

        <StageLabel>PostgreSQL</StageLabel>
        <div className="grid grid-cols-4 gap-2.5">
          <ArchNode icon={Database} title="10 tables" subtitle="multi-tenant core" tone="teal" />
          <ArchNode icon={ShieldCheck} title="RLS policies" subtitle="entity-scoped access" tone="emerald" />
          <ArchNode icon={Sigma} title="4 reporting views" subtitle="TB · P&L · VAT · BS" tone="sky" />
          <ArchNode icon={RefreshCw} title="Triggers" subtitle="auto-post + audit" tone="amber" />
        </div>
      </div>
    </DiagramFrame>
  );
}

/* --------------------------------- ERD ----------------------------------- */

interface ErdField {
  name: string;
  type: string;
  tag?: 'PK' | 'FK' | 'UQ' | 'GEN';
}

function ErdTable({
  name,
  tone,
  fields,
}: {
  name: string;
  tone: 'teal' | 'emerald' | 'navy' | 'amber';
  fields: ErdField[];
}) {
  const header = {
    teal: 'bg-teal-700 text-white',
    emerald: 'bg-emerald-700 text-white',
    navy: 'bg-[#0d2430] text-white',
    amber: 'bg-amber-600 text-white',
  }[tone];
  const tagStyles: Record<string, string> = {
    PK: 'bg-amber-100 text-amber-800',
    FK: 'bg-sky-100 text-sky-700',
    UQ: 'bg-violet-100 text-violet-700',
    GEN: 'bg-slate-200 text-slate-600',
  };
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,27,45,0.04)]">
      <div className={cn('flex items-center gap-2 px-3 py-2 font-mono text-[11.5px] font-semibold', header)}>
        <Table2 className="size-3.5 opacity-80" />
        {name}
      </div>
      <ul className="divide-y divide-slate-100">
        {fields.map((f) => (
          <li key={f.name} className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] leading-tight">
            <span className="font-mono font-medium text-slate-700">{f.name}</span>
            <span className="flex shrink-0 items-center gap-1">
              {f.tag ? (
                <span className={cn('rounded px-1 py-px font-mono text-[9px] font-bold', tagStyles[f.tag])}>{f.tag}</span>
              ) : null}
              <span className="font-mono text-[10px] text-slate-400">{f.type}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ErdDiagram() {
  return (
    <DiagramFrame eyebrow="Entity relationships" title="NexLedger PostgreSQL schema">
      <div className="min-w-[820px] space-y-5">
        <div>
          <StageLabel>Identity &amp; tenancy</StageLabel>
          <div className="grid grid-cols-3 gap-3">
            <ErdTable
              name="profiles"
              tone="navy"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'full_name', type: 'text' },
                { name: 'email', type: 'text', tag: 'UQ' },
                { name: 'phone / avatar_url', type: 'text' },
              ]}
            />
            <ErdTable
              name="entities"
              tone="navy"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'name / legal_name', type: 'text' },
                { name: 'trn_number', type: 'text' },
                { name: 'base_currency', type: 'char(3)' },
                { name: 'created_by', type: 'uuid', tag: 'FK' },
              ]}
            />
            <ErdTable
              name="entity_members"
              tone="navy"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'entity_id', type: 'uuid', tag: 'FK' },
                { name: 'user_id', type: 'uuid', tag: 'FK' },
                { name: 'role', type: 'entity_role' },
                { name: 'is_active', type: 'boolean' },
              ]}
            />
          </div>
        </div>

        <div>
          <StageLabel>Accounting core</StageLabel>
          <div className="grid grid-cols-4 gap-3">
            <ErdTable
              name="chart_of_accounts"
              tone="teal"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'entity_id', type: 'uuid', tag: 'FK' },
                { name: 'code', type: 'varchar(20)', tag: 'UQ' },
                { name: 'name', type: 'text' },
                { name: 'type', type: 'account_type' },
                { name: 'system_tag', type: 'varchar(50)' },
              ]}
            />
            <ErdTable
              name="journal_entries"
              tone="teal"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'entity_id', type: 'uuid', tag: 'FK' },
                { name: 'entry_number', type: 'text', tag: 'UQ' },
                { name: 'entry_date', type: 'date' },
                { name: 'currency / exchange_rate', type: 'char / num' },
                { name: 'status', type: 'journal_status' },
                { name: 'reference_type / _id', type: 'text / uuid' },
              ]}
            />
            <ErdTable
              name="journal_lines"
              tone="teal"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'journal_entry_id', type: 'uuid', tag: 'FK' },
                { name: 'account_id', type: 'uuid', tag: 'FK' },
                { name: 'debit_amount / credit_amount', type: 'numeric' },
                { name: 'debit_base / credit_base', type: 'numeric' },
                { name: 'vat_amount_base', type: 'numeric' },
              ]}
            />
            <ErdTable
              name="audit_logs"
              tone="teal"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'entity_id', type: 'uuid' },
                { name: 'actor_id', type: 'uuid', tag: 'FK' },
                { name: 'table_name / record_id', type: 'text / uuid' },
                { name: 'action', type: 'text' },
                { name: 'old_data / new_data', type: 'jsonb' },
              ]}
            />
          </div>
        </div>

        <div>
          <StageLabel>Operations</StageLabel>
          <div className="grid grid-cols-3 gap-3">
            <ErdTable
              name="projects"
              tone="emerald"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'entity_id', type: 'uuid', tag: 'FK' },
                { name: 'name / client_name', type: 'text' },
                { name: 'location_name / lat / lng', type: 'text / float' },
                { name: 'budget_amount', type: 'numeric' },
              ]}
            />
            <ErdTable
              name="workforce_shifts"
              tone="emerald"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'project_id', type: 'uuid', tag: 'FK' },
                { name: 'staff_id', type: 'uuid', tag: 'FK' },
                { name: 'shift_date / start_time / end_time', type: 'date / tz' },
                { name: 'status', type: 'shift_status' },
                { name: 'clock_in_at + lat/lng', type: 'tz / float' },
                { name: 'clock_out_at + lat/lng', type: 'tz / float' },
                { name: 'sales_reported / field_notes', type: 'num / text' },
              ]}
            />
            <ErdTable
              name="expense_claims"
              tone="emerald"
              fields={[
                { name: 'id', type: 'uuid', tag: 'PK' },
                { name: 'submitted_by', type: 'uuid', tag: 'FK' },
                { name: 'expense_account_id', type: 'uuid', tag: 'FK' },
                { name: 'project_id', type: 'uuid', tag: 'FK' },
                { name: 'gross_amount / vat_amount', type: 'numeric' },
                { name: 'net_amount', type: 'numeric', tag: 'GEN' },
                { name: 'receipt_path', type: 'text' },
                { name: 'status / reviewed_by / journal_entry_id', type: 'enum / fk' },
              ]}
            />
          </div>
        </div>
      </div>
    </DiagramFrame>
  );
}

/* --------------------------- Expense pipeline ---------------------------- */

const PIPELINE = [
  {
    icon: ReceiptText,
    tone: 'bg-teal-50 text-teal-700 ring-teal-600/10',
    actor: 'Field Staff · Mobile',
    title: 'Submit claim',
    detail: 'Receipt photo → private bucket, VAT & FX captured, status submitted',
  },
  {
    icon: Inbox,
    tone: 'bg-sky-50 text-sky-700 ring-sky-600/10',
    actor: 'Manager / Finance · Web or Mobile',
    title: 'Review & approve',
    detail: 'Receipt preview, journal preview, approve or reject with reason',
  },
  {
    icon: Zap,
    tone: 'bg-amber-50 text-amber-700 ring-amber-600/10',
    actor: 'Postgres trigger',
    title: 'Auto-post journal',
    detail: 'Dr Expense + Dr Input VAT / Cr Staff Reimbursements Payable',
  },
  {
    icon: BookOpen,
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
    actor: 'Reporting views',
    title: 'Ledger & reports update',
    detail: 'Trial Balance, P&L, VAT summary and dashboards reflect the entry',
  },
  {
    icon: Banknote,
    tone: 'bg-violet-50 text-violet-700 ring-violet-600/10',
    actor: 'Finance Admin · Web or Mobile',
    title: 'Mark paid',
    detail: 'Reimbursement settled, status paid, audit trail records every step',
  },
] as const;

export function ExpensePipeline() {
  return (
    <DiagramFrame eyebrow="Workflow" title="Expense claim → balanced journal → live reports">
      <div className="min-w-[900px]">
        <div className="flex items-stretch gap-2">
          {PIPELINE.map((step, i) => (
            <div key={step.title} className="flex min-w-0 flex-1 items-center gap-2">
              <div className="flex h-full min-w-0 flex-1 flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,27,45,0.04)]">
                <span className={cn('flex size-8 items-center justify-center rounded-lg ring-1', step.tone)}>
                  <step.icon className="size-4" />
                </span>
                <span className="mt-2.5 text-[9.5px] font-bold uppercase tracking-[0.09em] text-slate-400">
                  {step.actor}
                </span>
                <span className="mt-0.5 text-[12.5px] font-semibold leading-tight text-slate-900">{step.title}</span>
                <span className="mt-1.5 text-[11px] leading-[1.5] text-slate-500">{step.detail}</span>
              </div>
              {i < PIPELINE.length - 1 ? (
                <ArrowRight className="size-4 shrink-0 text-teal-500" aria-hidden="true" />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ---------------------- Onboarding / entity diagram ---------------------- */

export function OnboardingDiagram() {
  return (
    <DiagramFrame eyebrow="Decision flow" title="From credentials to a ready workspace">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-3 gap-3">
          <ArchNode
            icon={KeyRound}
            title="Authenticate"
            subtitle="Supabase Auth · signInWithPassword / signUp"
            items={['email + password', 'session persisted', 'JWT claims']}
            tone="emerald"
          />
          <ArchNode
            icon={ShieldCheck}
            title="Load auth context"
            subtitle="profiles + entity_members → entities"
            items={['profile', 'memberships[]', 'per-entity role']}
            tone="teal"
          />
          <ArchNode
            icon={Building2}
            title="Route by membership"
            subtitle="memberships.length === 0 ? onboarding : workspace"
            items={['active entity remembered', 'role-aware tabs / nav']}
            tone="violet"
          />
        </div>
        <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
          <ArrowDown className="size-3.5 text-teal-600" />
          <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-500 shadow-sm">
            no memberships yet
          </span>
        </div>
        <div className="mx-auto mt-3 max-w-xl">
          <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/60 p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 ring-1 ring-teal-600/15">
                <Database className="size-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-slate-900">
                  create_entity_with_default_coa() <span className="font-normal text-slate-500">RPC</span>
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                  Creates the entity, inserts the caller as <span className="font-semibold">owner</span> in{' '}
                  <span className="font-mono text-[11px]">entity_members</span>, and seeds 11 UAE accounts (CASH, AR,
                  INPUT_VAT, STAFF_PAYABLE, AP, OUTPUT_VAT, EQUITY, REVENUE, WAGES, TRAVEL, SUPPLIES) in one atomic call.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ---------------------------- Shared packages ---------------------------- */

const SHARED_ITEMS: Array<{ icon: LucideIcon; title: string; detail: string; tone: string }> = [
  { icon: FileText, title: 'types.ts', detail: 'Entities, accounts, journals, claims, shifts, reports, inputs', tone: 'bg-teal-50 text-teal-700' },
  { icon: ShieldCheck, title: 'permissions.ts', detail: 'can(role, permission) matrix + role labels and descriptions', tone: 'bg-emerald-50 text-emerald-700' },
  { icon: Sigma, title: 'currency.ts', detail: 'rounding, 6 currencies, indicative rates, formatting', tone: 'bg-amber-50 text-amber-700' },
  { icon: BookOpen, title: 'accounting.ts', detail: 'DEFAULT_COA, validateJournalLines, buildClaimJournalLines, computeTrialBalance / P&L / VAT / Balance Sheet', tone: 'bg-sky-50 text-sky-700' },
  { icon: ClipboardCheck, title: 'schemas.ts', detail: 'Zod schemas shared by web + mobile forms and validation', tone: 'bg-violet-50 text-violet-700' },
  { icon: Package, title: 'index.ts', detail: 'Single barrel export consumed by both applications', tone: 'bg-slate-100 text-slate-700' },
];

export function SharedPackageDiagram() {
  return (
    <DiagramFrame eyebrow="Package anatomy" title="@nexledger/shared modules">
      <div className="grid min-w-[560px] grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SHARED_ITEMS.map((item) => (
          <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-2.5">
              <span className={cn('flex size-8 items-center justify-center rounded-lg', item.tone)}>
                <item.icon className="size-4" />
              </span>
              <span className="font-mono text-[12px] font-semibold text-slate-900">{item.title}</span>
            </div>
            <p className="mt-2 text-[11.5px] leading-[1.55] text-slate-500">{item.detail}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[10.5px] font-medium text-slate-500">
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">apps/web · Next transpilePackages</span>
        <ArrowRight className="size-3.5 text-teal-500" aria-hidden="true" />
        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 font-mono text-teal-700">@nexledger/shared</span>
        <ArrowRight className="size-3.5 rotate-180 text-teal-500" aria-hidden="true" />
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">apps/mobile · Metro workspace resolution</span>
      </div>
    </DiagramFrame>
  );
}

/* -------------------------- Realtime fan-out map -------------------------- */

export function RealtimeDiagram() {
  return (
    <DiagramFrame eyebrow="Realtime" title="One channel, three tables, every client">
      <div className="grid min-w-[680px] grid-cols-[1fr_1.1fr_1fr] items-center gap-3">
        <div className="space-y-2">
          <ArchNode icon={Monitor} title="Web portal" subtitle="useRealtimeSync()" tone="teal" />
          <ArchNode icon={Smartphone} title="Mobile app" subtitle="useRealtimeSync()" tone="teal" />
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3 text-center">
          <span className="mx-auto flex size-8 items-center justify-center rounded-lg bg-white text-violet-700 ring-1 ring-violet-600/10">
            <Radio className="size-4" />
          </span>
          <p className="mt-2 font-mono text-[11px] font-semibold text-violet-900">supabase_realtime</p>
          <p className="mt-1 text-[10.5px] text-violet-700/80">channel: nexledger-operational-sync</p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
            {['expense_claims', 'workforce_shifts', 'journal_entries'].map((t) => (
              <span key={t} className="rounded-md border border-violet-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-violet-800">
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11.5px] text-slate-600">
            <RefreshCw className="size-4 shrink-0 text-teal-600" />
            <span>
              <span className="block font-semibold text-slate-900">postgres_changes *</span>
              on insert / update / delete
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11.5px] text-slate-600">
            <Server className="size-4 shrink-0 text-teal-600" />
            <span>
              <span className="block font-semibold text-slate-900">invalidateQueries()</span>
              refetch active entity data
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11.5px] text-slate-600">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            <span>
              <span className="block font-semibold text-slate-900">Fresh UI everywhere</span>
              web & mobile stay in lockstep
            </span>
          </div>
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ------------------------ Role-aware navigation map ---------------------- */

export function MobileNavDiagram() {
  return (
    <DiagramFrame eyebrow="Navigation" title="Expo app navigation tree (React Navigation 7)">
      <div className="min-w-[640px] space-y-3">
        <div className="mx-auto max-w-md rounded-xl border border-slate-700 bg-[#0d2430] px-4 py-3 text-center">
          <p className="font-mono text-[12px] font-semibold text-white">NavigationContainer</p>
          <p className="mt-0.5 text-[10.5px] text-slate-400">native-stack root · auth / onboarding / app keys</p>
        </div>
        <div className="flex justify-center" aria-hidden="true">
          <ArrowDown className="size-4 text-teal-600" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="flex items-center gap-2 font-mono text-[11.5px] font-semibold text-slate-900">
              <KeyRound className="size-3.5 text-emerald-600" /> !auth → LoginScreen
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">Sign in / create account, Supabase session in AsyncStorage.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="flex items-center gap-2 font-mono text-[11.5px] font-semibold text-slate-900">
              <Building2 className="size-3.5 text-violet-600" /> no memberships → CreateEntity
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">Single-screen onboarding stack creates the first entity + COA.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="flex items-center gap-2 font-mono text-[11.5px] font-semibold text-slate-900">
              <Layers className="size-3.5 text-teal-600" /> app stack → Tabs + 14 stack screens
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Tabs: Home · Claims · Approvals · Ledger · Shifts · More. Modals: ClaimForm, details, forms.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Role-aware tab sets</p>
          <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11.5px]">
            <div className="rounded-lg border border-teal-200/70 bg-teal-50/50 p-2.5">
              <p className="font-semibold text-teal-900">Owner · Finance Admin · Project Manager</p>
              <p className="mt-1 font-mono text-[10.5px] text-teal-700">Home · Claims · Approvals · Ledger · More</p>
            </div>
            <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 p-2.5">
              <p className="font-semibold text-emerald-900">Field Staff</p>
              <p className="mt-1 font-mono text-[10.5px] text-emerald-700">Home · Claims · Shifts · More</p>
            </div>
          </div>
        </div>
      </div>
    </DiagramFrame>
  );
}

/* ------------------------------- Data flow ------------------------------- */

const DATA_FLOW: Array<{ icon: LucideIcon; title: string; detail: string }> = [
  { icon: Smartphone, title: 'Screen calls hook', detail: 'useClaims() / useAccounts() keyed by [key, activeEntityId]' },
  { icon: Globe, title: 'Backend interface', detail: 'api.listClaims(entityId) → supabaseBackend implementation' },
  { icon: Database, title: 'Supabase client query', detail: 'PostgREST request with the signed-in user JWT' },
  { icon: ShieldCheck, title: 'RLS evaluates', detail: 'is_entity_member / has_entity_role filter rows in Postgres' },
  { icon: RefreshCw, title: 'Cache & render', detail: 'React Query stores the result; realtime invalidates on change' },
];

export function DataFlowDiagram() {
  return (
    <DiagramFrame eyebrow="Request lifecycle" title="From component to row and back">
      <div className="flex min-w-[820px] items-center gap-1.5">
        {DATA_FLOW.map((step, i) => (
          <div key={step.title} className="flex flex-1 items-center gap-1.5">
            <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3">
              <span className="flex size-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <step.icon className="size-3.5" />
              </span>
              <p className="mt-2 text-[11.5px] font-semibold leading-tight text-slate-900">{step.title}</p>
              <p className="mt-1 text-[10.5px] leading-[1.5] text-slate-500">{step.detail}</p>
            </div>
            {i < DATA_FLOW.length - 1 ? <ArrowRight className="size-3.5 shrink-0 text-teal-500" aria-hidden="true" /> : null}
          </div>
        ))}
      </div>
    </DiagramFrame>
  );
}
