'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock3,
  FilePlus2,
  Inbox,
  Percent,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  can,
  formatMoney,
  monthLabel,
  monthStart,
  type ExpenseClaim,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { formatDate, relativeTime } from '@/lib/utils';
import {
  useAuditLogs,
  useClaims,
  useJournals,
  useProfitAndLoss,
  useProjects,
  useProfiles,
  useTrialBalance,
  useVatSummary,
} from '@/lib/queries';
import { Avatar } from '@/components/avatar';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { ExpenseDonutChart, RevenueExpenseChart } from '@/components/charts';
import { ClaimStatusBadge } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ClaimReviewDialog } from '@/components/claims/review-claim-dialog';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function ManagerDashboard() {
  const { activeEntity, activeRole, auth } = useApp();
  const currency = activeEntity?.base_currency ?? 'AED';
  const { data: tb = [], isLoading: tbLoading } = useTrialBalance();
  const { data: pnl = [], isLoading: pnlLoading } = useProfitAndLoss();
  const { data: vat = [], isLoading: vatLoading } = useVatSummary();
  const { data: claims = [], isLoading: claimsLoading } = useClaims();
  const { data: journals, isLoading: journalsLoading } = useJournals();
  const { data: projects = [] } = useProjects();
  const { data: profiles = [] } = useProfiles();
  const { data: audit = [] } = useAuditLogs();

  const [review, setReview] = useState<{ claim: ExpenseClaim; decision: 'approve' | 'reject' } | null>(null);

  const loading = tbLoading || pnlLoading || vatLoading || claimsLoading;
  const currentMonth = monthStart(new Date().toISOString());

  const metrics = useMemo(() => {
    const revenue = pnl.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0);
    const expenses = pnl.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0);
    const netProfit = revenue - expenses;
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    const monthRevenue = pnl
      .filter((r) => r.category === 'revenue' && r.period_month === currentMonth)
      .reduce((s, r) => s + r.amount_base, 0);
    const monthExpenses = pnl
      .filter((r) => r.category === 'expense' && r.period_month === currentMonth)
      .reduce((s, r) => s + r.amount_base, 0);

    const balance = (codes: string[]) =>
      tb.filter((r) => codes.includes(r.code)).reduce((s, r) => s + r.net_balance, 0);
    const cash = balance(['1010', '1030']) - 0 || balance(['1010']);
    const bank = balance(['1010']);
    const receivables = balance(['1020']);
    const payables = -balance(['2020', '2010']);

    const outputVat = vat.reduce((s, r) => s + r.output_vat_payable, 0);
    const inputVat = vat.reduce((s, r) => s + r.input_vat_recoverable, 0);
    const netVat = outputVat - inputVat;
    const currentVat = vat.find((r) => r.vat_period === currentMonth);

    const pending = claims.filter((c) => c.status === 'submitted');
    const approvedUnpaid = claims.filter((c) => c.status === 'approved');
    const pendingTotal = pending.reduce((s, c) => s + c.gross_amount * c.exchange_rate, 0);
    const unpaidTotal = approvedUnpaid.reduce((s, c) => s + c.gross_amount * c.exchange_rate, 0);

    return {
      revenue,
      expenses,
      netProfit,
      margin,
      monthRevenue,
      monthExpenses,
      bank,
      cash,
      receivables,
      payables,
      outputVat,
      inputVat,
      netVat,
      currentVat,
      pending,
      pendingTotal,
      approvedUnpaid,
      unpaidTotal,
    };
  }, [claims, currentMonth, pnl, tb, vat]);

  const entries = journals?.entries ?? [];
  const lines = journals?.lines ?? [];
  const recentEntries = entries.slice(0, 5);
  const activeProjects = projects.filter((p) => p.is_active);
  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'System';

  const entryTotal = (entryId: string) =>
    lines.filter((l) => l.journal_entry_id === entryId).reduce((s, l) => s + l.debit_base, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${auth?.profile.full_name.split(' ')[0] ?? 'there'}`}
        description={
          activeEntity
            ? `${activeEntity.name} · ${activeEntity.base_currency} consolidated books · ${activeEntity.trn_number ? `TRN ${activeEntity.trn_number}` : 'TRN not set'}`
            : undefined
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/claims">
                <ReceiptText /> Expense claims
              </Link>
            </Button>
            {can(activeRole, 'manage_ledger') && (
              <Button asChild>
                <Link href="/ledger/new">
                  <FilePlus2 /> New journal entry
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* Primary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total revenue"
          value={formatMoney(metrics.revenue, currency)}
          icon={TrendingUp}
          tone="teal"
          loading={loading}
          hint={
            <span className="inline-flex items-center gap-1">
              <ArrowUpRight className="size-3.5 text-emerald-600" />
              {formatMoney(metrics.monthRevenue, currency, { compact: true })} posted this month
            </span>
          }
        />
        <StatCard
          title="Net profit"
          value={formatMoney(metrics.netProfit, currency)}
          icon={Percent}
          tone="indigo"
          loading={loading}
          hint={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                {metrics.margin.toFixed(1)}% margin
              </span>
              <span className="whitespace-nowrap">Expenses {formatMoney(metrics.expenses, currency, { compact: true })}</span>
            </span>
          }
        />
        <StatCard
          title="Cash & bank"
          value={formatMoney(metrics.bank, currency)}
          icon={Banknote}
          tone="sky"
          loading={loading}
          hint={`Receivables ${formatMoney(metrics.receivables, currency, { compact: true })} · Payables ${formatMoney(metrics.payables, currency, { compact: true })}`}
        />
        <StatCard
          title="VAT position (all periods)"
          value={formatMoney(metrics.netVat, currency)}
          icon={ShieldCheck}
          tone={metrics.netVat >= 0 ? 'amber' : 'teal'}
          loading={loading}
          hint={
            metrics.currentVat
              ? `This month: ${metrics.currentVat.net_vat_due >= 0 ? 'payable' : 'refundable'} ${formatMoney(Math.abs(metrics.currentVat.net_vat_due), currency, { compact: true })}`
              : 'No VAT activity this month yet'
          }
        />
      </div>

      {/* Operational KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Pending approvals"
          value={String(metrics.pending.length)}
          icon={Inbox}
          tone="amber"
          loading={claimsLoading}
          hint={`${formatMoney(metrics.pendingTotal, currency)} awaiting review`}
        />
        <StatCard
          title="Staff reimbursements payable"
          value={formatMoney(metrics.unpaidTotal, currency)}
          icon={Wallet}
          tone="rose"
          loading={claimsLoading}
          hint={`${metrics.approvedUnpaid.length} approved claim${metrics.approvedUnpaid.length === 1 ? '' : 's'} awaiting payout`}
        />
        <StatCard
          title="Accounts receivable"
          value={formatMoney(metrics.receivables, currency)}
          icon={BookOpen}
          tone="teal"
          loading={loading}
          hint="Client invoices not yet settled"
        />
        <StatCard
          title="Active projects"
          value={String(activeProjects.length)}
          icon={Briefcase}
          tone="slate"
          loading={journalsLoading}
          hint={`${formatMoney(activeProjects.reduce((s, p) => s + p.budget_amount, 0), currency, { compact: true })} total budget`}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Revenue vs expenses</CardTitle>
              <CardDescription>Posted journal activity in {currency}, by month</CardDescription>
            </div>
            <div className="hidden items-center gap-4 text-[11px] text-muted-foreground sm:flex">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-1" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-2" /> Expenses
              </span>
            </div>
          </CardHeader>
          <CardContent>
            {pnlLoading ? <Skeleton className="h-[270px] w-full" /> : <RevenueExpenseChart rows={pnl} currency={currency} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Expense breakdown</CardTitle>
            <CardDescription>By account, all posted entries</CardDescription>
          </CardHeader>
          <CardContent>
            {pnlLoading ? <Skeleton className="h-[220px] w-full" /> : <ExpenseDonutChart rows={pnl} currency={currency} />}
          </CardContent>
        </Card>
      </div>

      {/* Bottom grid */}
      <div className="grid gap-4 xl:grid-cols-3">
        {/* Pending approvals */}
        <Card className="xl:col-span-1">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Approval queue</CardTitle>
              <CardDescription>Submitted claims waiting for review</CardDescription>
            </div>
            {can(activeRole, 'review_claims') && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/approvals">View all</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {claimsLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
            ) : metrics.pending.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-8 text-center">
                <CheckCircle2 className="size-6 text-emerald-500" />
                <p className="mt-2 text-sm font-medium text-foreground">All caught up</p>
                <p className="text-xs text-muted-foreground">No claims are waiting for approval.</p>
              </div>
            ) : (
              metrics.pending.slice(0, 4).map((claim) => (
                <div
                  key={claim.id}
                  className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-muted/40"
                >
                  <Avatar name={profileName(claim.submitted_by)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{claim.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {profileName(claim.submitted_by)} · {relativeTime(claim.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-[13px] font-semibold text-foreground">
                      {formatMoney(claim.gross_amount, claim.currency)}
                    </p>
                    {can(activeRole, 'review_claims') && (
                      <button
                        type="button"
                        onClick={() => setReview({ claim, decision: 'approve' })}
                        className="mt-0.5 cursor-pointer text-[11px] font-medium text-primary hover:underline"
                      >
                        Review
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent journals */}
        <Card className="xl:col-span-1">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent journal entries</CardTitle>
              <CardDescription>Latest postings to the general ledger</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/ledger">Open ledger</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-1">
            {journalsLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)
            ) : recentEntries.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No journal entries yet.</p>
            ) : (
              recentEntries.map((e) => (
                <Link
                  key={e.id}
                  href="/ledger"
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <BookOpen className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{e.description}</p>
                    <p className="truncate font-mono text-[10px] text-muted-foreground">
                      {e.entry_number} · {formatDate(e.entry_date)}
                    </p>
                  </div>
                  <span className="num shrink-0 text-[13px] font-semibold text-foreground">
                    {formatMoney(entryTotal(e.id), e.currency)}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Activity */}
        <Card className="xl:col-span-1">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Audit activity</CardTitle>
              <CardDescription>Immutable trail of financial mutations</CardDescription>
            </div>
            {can(activeRole, 'view_audit') && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/audit">Full trail</Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {audit.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-4">
                {audit.slice(0, 5).map((log) => (
                  <li key={log.id} className="relative">
                    <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-card bg-primary" />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] text-foreground">
                          <span className="font-medium">{profileName(log.actor_id)}</span>{' '}
                          <span className="text-muted-foreground">{log.action === 'INSERT' ? 'created' : 'updated'}</span>{' '}
                          <span className="font-medium">{log.table_name === 'expense_claims' ? 'expense claim' : 'journal entry'}</span>
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                          {log.record_id.slice(0, 8)}… · {log.table_name}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{relativeTime(log.created_at)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <Badge variant="outline">Period</Badge>
        <span>
          Latest posting month: {monthLabel(currentMonth)} · {entries.length} journal entries · {claims.length} claims ·{' '}
          {projects.length} projects
        </span>
      </div>

      <ClaimReviewDialog
        claim={review?.claim ?? null}
        decision={review?.decision ?? 'approve'}
        open={Boolean(review)}
        onOpenChange={(o) => {
          if (!o) setReview(null);
        }}
      />
    </div>
  );
}
