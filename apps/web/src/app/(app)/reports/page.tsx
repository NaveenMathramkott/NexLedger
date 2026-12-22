'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Percent,
  ReceiptText,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  can,
  computeBalanceSheet,
  formatMoney,
  monthLabel,
  round2,
  type ProfitAndLossRow,
  type TrialBalanceRow,
  type VatSummaryRow,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useProfitAndLoss, useTrialBalance, useVatSummary } from '@/lib/queries';
import { cn, downloadCsv } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { NoAccess } from '@/components/no-access';
import { RevenueExpenseChart, ExpenseDonutChart, VatBarChart } from '@/components/charts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type ReportTab = 'trial-balance' | 'pnl' | 'balance-sheet' | 'vat';
type PeriodFilter = 'all' | string;

function MoneyCell({ value, bold, muted }: { value: number; bold?: boolean; muted?: boolean }) {
  const zero = Math.abs(value) < 0.005;
  return (
    <span
      className={cn(
        'num tabular-nums',
        bold ? 'font-semibold text-foreground' : zero ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      {zero ? '—' : formatMoney(value)}
    </span>
  );
}

export default function ReportsPage() {
  const { activeRole, activeEntity } = useApp();
  const currency = activeEntity?.base_currency ?? 'AED';
  const { data: tb = [], isLoading: tbLoading } = useTrialBalance();
  const { data: pnl = [], isLoading: pnlLoading } = useProfitAndLoss();
  const { data: vat = [], isLoading: vatLoading } = useVatSummary();

  const [tab, setTab] = useState<ReportTab>('trial-balance');
  const [pnlPeriod, setPnlPeriod] = useState<PeriodFilter>('all');

  const balanceSheet = useMemo(() => computeBalanceSheet(tb), [tb]);

  const tbTotals = useMemo(() => {
    const debit = round2(tb.reduce((s, r) => s + r.total_debit, 0));
    const credit = round2(tb.reduce((s, r) => s + r.total_credit, 0));
    return { debit, credit, diff: round2(debit - credit), balanced: Math.abs(debit - credit) < 0.01 };
  }, [tb]);

  const pnlMonths = useMemo(
    () => Array.from(new Set(pnl.map((r) => r.period_month))).sort((a, b) => b.localeCompare(a)),
    [pnl],
  );

  const filteredPnl = useMemo(
    () => (pnlPeriod === 'all' ? pnl : pnl.filter((r) => r.period_month === pnlPeriod)),
    [pnl, pnlPeriod],
  );

  const pnlSummary = useMemo(() => {
    const group = (category: 'revenue' | 'expense') => {
      const map = new Map<string, ProfitAndLossRow>();
      for (const r of filteredPnl) {
        if (r.category !== category) continue;
        const existing = map.get(r.code);
        if (existing) existing.amount_base = round2(existing.amount_base + r.amount_base);
        else map.set(r.code, { ...r });
      }
      return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
    };
    const revenueRows = group('revenue');
    const expenseRows = group('expense');
    const revenue = round2(revenueRows.reduce((s, r) => s + r.amount_base, 0));
    const expenses = round2(expenseRows.reduce((s, r) => s + r.amount_base, 0));
    const netProfit = round2(revenue - expenses);
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    return { revenueRows, expenseRows, revenue, expenses, netProfit, margin };
  }, [filteredPnl]);

  const vatTotals = useMemo(() => {
    const output = round2(vat.reduce((s, r) => s + r.output_vat_payable, 0));
    const input = round2(vat.reduce((s, r) => s + r.input_vat_recoverable, 0));
    return { output, input, net: round2(output - input) };
  }, [vat]);

  const exportTrialBalance = () => {
    downloadCsv(
      `trial-balance-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Code', 'Account', 'Type', 'Total debit', 'Total credit', 'Net balance', 'Currency'],
      tb.map((r) => [r.code, r.account_name, r.account_type, r.total_debit, r.total_credit, r.net_balance, currency]),
    );
  };

  const exportPnl = () => {
    downloadCsv(
      `profit-and-loss-${pnlPeriod === 'all' ? 'all-periods' : pnlPeriod}.csv`,
      ['Period', 'Category', 'Code', 'Account', 'Amount (base)', 'Currency'],
      filteredPnl.map((r) => [r.period_month, r.category, r.code, r.account_name, r.amount_base, currency]),
    );
  };

  const exportBalanceSheet = () => {
    const rows: (string | number)[][] = [];
    const push = (section: string, items: { code: string; name: string; amount: number }[]) => {
      for (const l of items) rows.push([section, l.code, l.name, l.amount, currency]);
    };
    push('Assets', balanceSheet.assets);
    push('Liabilities', balanceSheet.liabilities);
    push('Equity', balanceSheet.equity);
    downloadCsv(
      `balance-sheet-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Section', 'Code', 'Account', 'Amount', 'Currency'],
      rows,
    );
  };

  const exportVat = () => {
    downloadCsv(
      `vat-return-summary-${new Date().toISOString().slice(0, 10)}.csv`,
      ['VAT period', 'Output VAT payable', 'Input VAT recoverable', 'Net VAT due', 'Currency'],
      vat.map((r) => [r.vat_period, r.output_vat_payable, r.input_vat_recoverable, r.net_vat_due, currency]),
    );
  };

  if (!can(activeRole, 'view_reports')) {
    return <NoAccess role={activeRole} resource="financial reports" />;
  }

  const exportActive = () => {
    if (tab === 'trial-balance') exportTrialBalance();
    else if (tab === 'pnl') exportPnl();
    else if (tab === 'balance-sheet') exportBalanceSheet();
    else exportVat();
  };

  const balanceSheetRows = (section: 'assets' | 'liabilities' | 'equity') => {
    const lines = balanceSheet[section];
    if (lines.length === 0)
      return (
        <tr className="border-t border-border/60">
          <td colSpan={3} className="px-3.5 py-4 text-xs text-muted-foreground">
            No balances in this section yet.
          </td>
        </tr>
      );
    return lines.map((l) => (
      <tr key={`${section}-${l.code}-${l.name}`} className="border-t border-border/60">
        <td className="w-16 px-3.5 py-2.5 font-mono text-xs text-muted-foreground">{l.code}</td>
        <td className="px-3.5 py-2.5 text-[13px] text-foreground">{l.name}</td>
        <td className="num px-3.5 py-2.5 text-right text-[13px] font-medium text-foreground">
          {formatMoney(l.amount, currency)}
        </td>
      </tr>
    ));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        description={`Live statements for ${activeEntity?.name ?? 'this entity'} in ${currency}, computed from posted journal entries only (view_trial_balance, view_profit_and_loss, view_vat_summary).`}
        actions={
          <Button variant="outline" onClick={exportActive}>
            <Download /> Export CSV
          </Button>
        }
      />

      {/* At-a-glance tiles */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Trial balance</p>
            <Scale className="size-4 text-teal-600" />
          </div>
          <p className="num mt-1.5 text-xl font-semibold text-foreground">{formatMoney(tbTotals.debit, currency)}</p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
            {tbTotals.balanced ? (
              <>
                <CheckCircle2 className="size-3.5 text-emerald-600" /> Debits = Credits · balanced
              </>
            ) : (
              <>Out of balance by {formatMoney(Math.abs(tbTotals.diff), currency)}</>
            )}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Revenue (all periods)</p>
            <TrendingUp className="size-4 text-emerald-600" />
          </div>
          <p className="num mt-1.5 text-xl font-semibold text-foreground">
            {formatMoney(pnl.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0), currency)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">{pnlMonths.length} active month{pnlMonths.length === 1 ? '' : 's'}</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Net profit (all periods)</p>
            <Percent className="size-4 text-indigo-600" />
          </div>
          <p className="num mt-1.5 text-xl font-semibold text-foreground">
            {formatMoney(
              pnl.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0) -
                pnl.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0),
              currency,
            )}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Revenue less expenses, base currency</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Net VAT position</p>
            <ShieldCheck className="size-4 text-amber-600" />
          </div>
          <p className="num mt-1.5 text-xl font-semibold text-foreground">{formatMoney(vatTotals.net, currency)}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {vatTotals.net >= 0 ? 'Payable to FTA' : 'Refundable / credit carried forward'}
          </p>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as ReportTab)}>
        <TabsList>
          <TabsTrigger value="trial-balance">
            <Scale className="size-3.5" /> Trial Balance
          </TabsTrigger>
          <TabsTrigger value="pnl">
            <BarChart3 className="size-3.5" /> Profit &amp; Loss
          </TabsTrigger>
          <TabsTrigger value="balance-sheet">
            <Landmark className="size-3.5" /> Balance Sheet
          </TabsTrigger>
          <TabsTrigger value="vat">
            <ReceiptText className="size-3.5" /> VAT Return
          </TabsTrigger>
        </TabsList>

        {/* ------------------------------ Trial Balance ----------------------------- */}
        <TabsContent value="trial-balance">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-[15px]">Trial Balance</CardTitle>
                <CardDescription>
                  All accounts with posted activity, in {currency}. {tb.length} accounts in the chart.
                </CardDescription>
              </div>
              <Badge variant={tbTotals.balanced ? 'success' : 'destructive'}>
                {tbTotals.balanced ? 'Balanced' : 'Out of balance'}
              </Badge>
            </CardHeader>
            <CardContent>
              {tbLoading ? (
                <Skeleton className="h-72 w-full" />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left font-semibold">Code</th>
                        <th className="px-3.5 py-2.5 text-left font-semibold">Account</th>
                        <th className="hidden px-3.5 py-2.5 text-left font-semibold sm:table-cell">Type</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Debit</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Credit</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Net balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tb.map((r: TrialBalanceRow) => (
                        <tr key={r.account_id} className="border-t border-border/60 hover:bg-muted/20">
                          <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-foreground">{r.code}</td>
                          <td className="px-3.5 py-2.5 text-[13px] text-foreground">{r.account_name}</td>
                          <td className="hidden px-3.5 py-2.5 text-xs text-muted-foreground sm:table-cell">
                            {ACCOUNT_TYPE_LABELS[r.account_type]}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[13px]">
                            <MoneyCell value={r.total_debit} />
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[13px]">
                            <MoneyCell value={r.total_credit} />
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-[13px]">
                            <MoneyCell value={r.net_balance} bold />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 border-border bg-muted/40">
                      <tr>
                        <td colSpan={3} className="px-3.5 py-3 text-[13px] font-semibold text-foreground">
                          Totals ({currency})
                        </td>
                        <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                          {formatMoney(tbTotals.debit, currency)}
                        </td>
                        <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                          {formatMoney(tbTotals.credit, currency)}
                        </td>
                        <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                          {formatMoney(tbTotals.diff, currency)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                <FileSpreadsheet className="mt-0.5 size-3.5 shrink-0" />
                Computed by the <code className="rounded bg-muted px-1">view_trial_balance</code> view, which only includes
                lines from journal entries with status <code className="rounded bg-muted px-1">posted</code>. Debits and
                credits must always tie out.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------- P&L ---------------------------------- */}
        <TabsContent value="pnl">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Showing {pnlPeriod === 'all' ? 'all posted periods' : monthLabel(pnlPeriod)} · {currency}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Period</span>
                <Select value={pnlPeriod} onValueChange={setPnlPeriod}>
                  <SelectTrigger className="w-[190px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All periods</SelectItem>
                    {pnlMonths.map((m) => (
                      <SelectItem key={m} value={m}>
                        {monthLabel(m)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle>Revenue vs expenses</CardTitle>
                  <CardDescription>Last six months of posted activity in {currency}</CardDescription>
                </CardHeader>
                <CardContent>
                  {pnlLoading ? <Skeleton className="h-[270px] w-full" /> : <RevenueExpenseChart rows={pnl} currency={currency} />}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Expense mix</CardTitle>
                  <CardDescription>Share of total expenses by account</CardDescription>
                </CardHeader>
                <CardContent>
                  {pnlLoading ? <Skeleton className="h-[220px] w-full" /> : <ExpenseDonutChart rows={pnl} currency={currency} />}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-[15px]">Profit &amp; Loss Statement</CardTitle>
                  <CardDescription>
                    {pnlPeriod === 'all' ? 'All posted periods combined' : monthLabel(pnlPeriod)} · base currency {currency}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={exportPnl} disabled={filteredPnl.length === 0}>
                  <Download /> Export
                </Button>
              </CardHeader>
              <CardContent>
                {pnlLoading ? (
                  <Skeleton className="h-64 w-full" />
                ) : (
                  <div className="space-y-6">
                    {/* Revenue */}
                    <section>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                          <TrendingUp className="size-4" />
                        </span>
                        <h3 className="text-[13px] font-semibold text-foreground">Revenue</h3>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-border">
                        <table className="w-full text-sm">
                          <tbody>
                            {pnlSummary.revenueRows.length === 0 ? (
                              <tr>
                                <td className="px-3.5 py-3 text-xs text-muted-foreground">No revenue posted in this period.</td>
                              </tr>
                            ) : (
                              pnlSummary.revenueRows.map((r) => (
                                <tr key={r.code} className="border-b border-border/60 last:border-0">
                                  <td className="w-16 px-3.5 py-2.5 font-mono text-xs text-muted-foreground">{r.code}</td>
                                  <td className="px-3.5 py-2.5 text-[13px] text-foreground">{r.account_name}</td>
                                  <td className="px-3.5 py-2.5 text-right text-[13px]">
                                    <MoneyCell value={r.amount_base} />
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          <tfoot className="border-t border-border bg-muted/40">
                            <tr>
                              <td colSpan={2} className="px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                                Total revenue
                              </td>
                              <td className="num px-3.5 py-2.5 text-right text-[13px] font-semibold text-emerald-700">
                                {formatMoney(pnlSummary.revenue, currency)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </section>

                    {/* Expenses */}
                    <section>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                          <TrendingDown className="size-4" />
                        </span>
                        <h3 className="text-[13px] font-semibold text-foreground">Expenses</h3>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-border">
                        <table className="w-full text-sm">
                          <tbody>
                            {pnlSummary.expenseRows.length === 0 ? (
                              <tr>
                                <td className="px-3.5 py-3 text-xs text-muted-foreground">No expenses posted in this period.</td>
                              </tr>
                            ) : (
                              pnlSummary.expenseRows.map((r) => (
                                <tr key={r.code} className="border-b border-border/60 last:border-0">
                                  <td className="w-16 px-3.5 py-2.5 font-mono text-xs text-muted-foreground">{r.code}</td>
                                  <td className="px-3.5 py-2.5 text-[13px] text-foreground">{r.account_name}</td>
                                  <td className="px-3.5 py-2.5 text-right text-[13px]">
                                    <MoneyCell value={r.amount_base} />
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          <tfoot className="border-t border-border bg-muted/40">
                            <tr>
                              <td colSpan={2} className="px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                                Total expenses
                              </td>
                              <td className="num px-3.5 py-2.5 text-right text-[13px] font-semibold text-rose-700">
                                {formatMoney(pnlSummary.expenses, currency)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </section>

                    {/* Net profit */}
                    <div
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4',
                        pnlSummary.netProfit >= 0
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-rose-200 bg-rose-50/70',
                      )}
                    >
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Net profit</p>
                        <p
                          className={cn(
                            'num mt-1 text-2xl font-semibold tracking-tight',
                            pnlSummary.netProfit >= 0 ? 'text-emerald-800' : 'text-rose-800',
                          )}
                        >
                          {formatMoney(pnlSummary.netProfit, currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Net margin</p>
                        <p className="num mt-1 text-lg font-semibold text-foreground">{pnlSummary.margin.toFixed(1)}%</p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ------------------------------ Balance Sheet ----------------------------- */}
        <TabsContent value="balance-sheet">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-[15px]">Balance Sheet</CardTitle>
                <CardDescription>
                  Assets, liabilities and equity as of today, including current-period earnings · {currency}
                </CardDescription>
              </div>
              <Badge variant={balanceSheet.balanced ? 'success' : 'destructive'}>
                {balanceSheet.balanced ? 'Assets = Liabilities + Equity' : 'Check failed'}
              </Badge>
            </CardHeader>
            <CardContent>
              {tbLoading ? (
                <Skeleton className="h-72 w-full" />
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {/* Left: assets */}
                  <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border border-border">
                      <div className="flex items-center justify-between border-b border-border bg-teal-50/70 px-3.5 py-3">
                        <p className="text-[13px] font-semibold text-teal-900">Assets</p>
                        <p className="num text-[13px] font-semibold text-teal-900">{formatMoney(balanceSheet.totalAssets, currency)}</p>
                      </div>
                      <table className="w-full text-sm">
                        <tbody>{balanceSheetRows('assets')}</tbody>
                        <tfoot className="border-t border-border bg-muted/40">
                          <tr>
                            <td colSpan={2} className="px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                              Total assets
                            </td>
                            <td className="num px-3.5 py-2.5 text-right text-[13px] font-semibold text-foreground">
                              {formatMoney(balanceSheet.totalAssets, currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Right: liabilities + equity */}
                  <div className="space-y-4">
                    <div className="overflow-hidden rounded-xl border border-border">
                      <div className="flex items-center justify-between border-b border-border bg-amber-50/70 px-3.5 py-3">
                        <p className="text-[13px] font-semibold text-amber-900">Liabilities</p>
                        <p className="num text-[13px] font-semibold text-amber-900">{formatMoney(balanceSheet.totalLiabilities, currency)}</p>
                      </div>
                      <table className="w-full text-sm">
                        <tbody>{balanceSheetRows('liabilities')}</tbody>
                        <tfoot className="border-t border-border bg-muted/40">
                          <tr>
                            <td colSpan={2} className="px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                              Total liabilities
                            </td>
                            <td className="num px-3.5 py-2.5 text-right text-[13px] font-semibold text-foreground">
                              {formatMoney(balanceSheet.totalLiabilities, currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border">
                      <div className="flex items-center justify-between border-b border-border bg-indigo-50/70 px-3.5 py-3">
                        <p className="text-[13px] font-semibold text-indigo-900">Equity</p>
                        <p className="num text-[13px] font-semibold text-indigo-900">{formatMoney(balanceSheet.totalEquity, currency)}</p>
                      </div>
                      <table className="w-full text-sm">
                        <tbody>{balanceSheetRows('equity')}</tbody>
                        <tfoot className="border-t border-border bg-muted/40">
                          <tr>
                            <td colSpan={2} className="px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                              Total equity
                            </td>
                            <td className="num px-3.5 py-2.5 text-right text-[13px] font-semibold text-foreground">
                              {formatMoney(balanceSheet.totalEquity, currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3.5 py-3">
                      <p className="text-[13px] font-semibold text-foreground">Total liabilities &amp; equity</p>
                      <p className="num text-[13px] font-semibold text-foreground">
                        {formatMoney(balanceSheet.totalLiabilitiesAndEquity, currency)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Current-period earnings ({formatMoney(balanceSheet.currentEarnings, currency)}) are revenue less expenses
                from all posted entries, added to equity so the statement balances.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------- VAT ---------------------------------- */}
        <TabsContent value="vat">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="p-5">
                <p className="text-xs font-medium text-muted-foreground">Output VAT payable (collected on sales)</p>
                <p className="num mt-1.5 text-xl font-semibold text-foreground">{formatMoney(vatTotals.output, currency)}</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs font-medium text-muted-foreground">Input VAT recoverable (paid on expenses)</p>
                <p className="num mt-1.5 text-xl font-semibold text-foreground">{formatMoney(vatTotals.input, currency)}</p>
              </Card>
              <Card
                className={cn(
                  'p-5',
                  vatTotals.net >= 0 ? 'border-amber-200 bg-amber-50/50' : 'border-emerald-200 bg-emerald-50/50',
                )}
              >
                <p className="text-xs font-medium text-muted-foreground">Net VAT {vatTotals.net >= 0 ? 'due to FTA' : 'refundable'}</p>
                <p className="num mt-1.5 text-xl font-semibold text-foreground">{formatMoney(vatTotals.net, currency)}</p>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Output vs input VAT by month</CardTitle>
                  <CardDescription>UAE standard rate 5% · last six VAT periods</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={exportVat} disabled={vat.length === 0}>
                  <Download /> Export VAT summary
                </Button>
              </CardHeader>
              <CardContent>
                {vatLoading ? <Skeleton className="h-[250px] w-full" /> : <VatBarChart rows={vat} currency={currency} />}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-[15px]">VAT Return Summary</CardTitle>
                  <CardDescription>
                    Monthly UAE VAT position from <code className="rounded bg-muted px-1">view_vat_summary</code> — output VAT
                    on account 2050, input VAT on account 1050.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {vatLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : vat.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
                    No VAT activity posted yet. Post a client invoice or approve a VAT-inclusive expense claim.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="px-3.5 py-2.5 text-left font-semibold">VAT period</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Output VAT payable</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Input VAT recoverable</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Net VAT due</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vat.map((r: VatSummaryRow) => (
                          <tr key={r.vat_period} className="border-t border-border/60 hover:bg-muted/20">
                            <td className="px-3.5 py-2.5 text-[13px] font-medium text-foreground">{monthLabel(r.vat_period)}</td>
                            <td className="px-3.5 py-2.5 text-right text-[13px]">
                              <MoneyCell value={r.output_vat_payable} />
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-[13px]">
                              <MoneyCell value={r.input_vat_recoverable} />
                            </td>
                            <td className="px-3.5 py-2.5 text-right text-[13px]">
                              <MoneyCell value={r.net_vat_due} bold />
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              <Badge variant={r.net_vat_due > 0 ? 'warning' : r.net_vat_due < 0 ? 'success' : 'secondary'}>
                                {r.net_vat_due > 0 ? 'Payable' : r.net_vat_due < 0 ? 'Refundable' : 'Nil'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t-2 border-border bg-muted/40">
                        <tr>
                          <td className="px-3.5 py-3 text-[13px] font-semibold text-foreground">All periods</td>
                          <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                            {formatMoney(vatTotals.output, currency)}
                          </td>
                          <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                            {formatMoney(vatTotals.input, currency)}
                          </td>
                          <td className="num px-3.5 py-3 text-right text-[13px] font-semibold text-foreground">
                            {formatMoney(vatTotals.net, currency)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                  UAE VAT returns are normally filed monthly or quarterly. This summary is management information — confirm
                  treatment with your tax advisor before filing.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
