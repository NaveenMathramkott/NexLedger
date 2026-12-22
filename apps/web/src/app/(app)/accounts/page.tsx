'use client';

import { useMemo } from 'react';
import {
  Landmark,
  ListTree,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPE_ORDER,
  can,
  formatMoney,
  round2,
  type Account,
  type AccountType,
  type TrialBalanceRow,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useAccounts, useTrialBalance } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { AccountFormDialog } from '@/components/accounts/account-form-dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const TYPE_META: Record<AccountType, { icon: typeof Landmark; tone: string; blurb: string }> = {
  asset: { icon: Wallet, tone: 'bg-teal-50 text-teal-700', blurb: 'What the entity owns — bank, receivables and recoverable input VAT.' },
  liability: { icon: Scale, tone: 'bg-amber-50 text-amber-700', blurb: 'What the entity owes — staff reimbursements, suppliers and output VAT.' },
  equity: { icon: Landmark, tone: 'bg-indigo-50 text-indigo-700', blurb: 'Owner capital and retained earnings.' },
  revenue: { icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-700', blurb: 'Income earned from client campaigns and projects.' },
  expense: { icon: TrendingDown, tone: 'bg-rose-50 text-rose-700', blurb: 'Costs incurred in delivering activations, including field wages and travel.' },
};

function prettyTag(tag?: string | null) {
  if (!tag) return null;
  return tag.replace(/_/g, ' ').toLowerCase();
}

export default function AccountsPage() {
  const { activeRole, activeEntity } = useApp();
  const { data: accounts = [], isLoading } = useAccounts();
  const { data: tb = [] } = useTrialBalance();

  const currency = activeEntity?.base_currency ?? 'AED';
  const canManage = can(activeRole, 'manage_accounts');

  const tbByAccount = useMemo(() => new Map(tb.map((r) => [r.account_id, r])), [tb]);

  const grouped = useMemo(() => {
    const map = new Map<AccountType, Account[]>();
    for (const t of ACCOUNT_TYPE_ORDER) map.set(t, []);
    for (const a of accounts) {
      const list = map.get(a.type) ?? [];
      list.push(a);
      map.set(a.type, list);
    }
    return map;
  }, [accounts]);

  const totals = useMemo(() => {
    const sumNet = (type: AccountType, sign = 1) =>
      round2(
        tb
          .filter((r) => r.account_type === type)
          .reduce((s, r) => s + sign * (r.net_balance as number), 0),
      );
    return {
      assets: sumNet('asset'),
      liabilities: sumNet('liability', -1),
      equity: sumNet('equity', -1),
      revenue: sumNet('revenue', -1),
      expenses: sumNet('expense'),
    };
  }, [tb]);

  const netBalanceLabel = (row?: TrialBalanceRow) => {
    if (!row) return '—';
    const normalDebit = row.account_type === 'asset' || row.account_type === 'expense';
    const bal = normalDebit ? row.net_balance : -row.net_balance;
    return formatMoney(bal, currency);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chart of Accounts"
        description={`The ${accounts.length}-account ledger structure for ${activeEntity?.name ?? 'this entity'}, with live balances from posted journal entries.`}
        actions={canManage ? <AccountFormDialog /> : undefined}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Assets" value={formatMoney(totals.assets, currency)} icon={Wallet} tone="teal" loading={isLoading} hint="Total debit balances" />
        <StatCard title="Liabilities" value={formatMoney(totals.liabilities, currency)} icon={Scale} tone="amber" loading={isLoading} hint="Total credit balances" />
        <StatCard title="Equity" value={formatMoney(totals.equity, currency)} icon={Landmark} tone="indigo" loading={isLoading} hint="Owner capital" />
        <StatCard title="Revenue" value={formatMoney(totals.revenue, currency)} icon={TrendingUp} tone="sky" loading={isLoading} hint="All posted periods" />
        <StatCard title="Expenses" value={formatMoney(totals.expenses, currency)} icon={TrendingDown} tone="rose" loading={isLoading} hint="All posted periods" />
      </div>

      {!canManage && (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          <ListTree className="mr-1.5 inline size-3.5" />
          You have read-only access to the chart of accounts. Owners and Finance Admins can add new accounts.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {ACCOUNT_TYPE_ORDER.map((type) => {
            const list = grouped.get(type) ?? [];
            const meta = TYPE_META[type];
            const Icon = meta.icon;
            return (
              <Card key={type}>
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', meta.tone)}>
                      <Icon className="size-4.5" />
                    </span>
                    <div>
                      <CardTitle className="text-[15px]">{ACCOUNT_TYPE_LABELS[type]}</CardTitle>
                      <CardDescription className="mt-0.5">{meta.blurb}</CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {list.length} account{list.length === 1 ? '' : 's'}
                  </Badge>
                </CardHeader>
                <CardContent className="pt-0">
                  {list.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      No accounts of this type yet.
                    </p>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                          <tr>
                            <th className="px-3.5 py-2.5 text-left font-semibold">Code</th>
                            <th className="px-3.5 py-2.5 text-left font-semibold">Account</th>
                            <th className="hidden px-3.5 py-2.5 text-left font-semibold sm:table-cell">Role</th>
                            <th className="hidden px-3.5 py-2.5 text-right font-semibold md:table-cell">Total debits</th>
                            <th className="hidden px-3.5 py-2.5 text-right font-semibold md:table-cell">Total credits</th>
                            <th className="px-3.5 py-2.5 text-right font-semibold">Balance ({currency})</th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map((a) => {
                            const row = tbByAccount.get(a.id);
                            const zero = !row || (row.total_debit === 0 && row.total_credit === 0);
                            return (
                              <tr key={a.id} className="border-t border-border/70 hover:bg-muted/30">
                                <td className="px-3.5 py-2.5 align-top font-mono text-xs font-semibold text-foreground">
                                  {a.code}
                                </td>
                                <td className="px-3.5 py-2.5 align-top">
                                  <p className="text-[13px] font-medium text-foreground">{a.name}</p>
                                  {a.system_tag && (
                                    <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                      {prettyTag(a.system_tag)}
                                    </span>
                                  )}
                                </td>
                                <td className="hidden px-3.5 py-2.5 align-top text-xs text-muted-foreground sm:table-cell">
                                  {a.is_active ? 'Active' : 'Archived'}
                                </td>
                                <td className="num hidden px-3.5 py-2.5 text-right align-top text-xs text-muted-foreground md:table-cell">
                                  {row && row.total_debit > 0 ? formatMoney(row.total_debit, currency) : '—'}
                                </td>
                                <td className="num hidden px-3.5 py-2.5 text-right align-top text-xs text-muted-foreground md:table-cell">
                                  {row && row.total_credit > 0 ? formatMoney(row.total_credit, currency) : '—'}
                                </td>
                                <td
                                  className={cn(
                                    'num px-3.5 py-2.5 text-right align-top text-[13px] font-semibold',
                                    zero ? 'text-muted-foreground' : 'text-foreground',
                                  )}
                                >
                                  {zero ? '—' : netBalanceLabel(row)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
