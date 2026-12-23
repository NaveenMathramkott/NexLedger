import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  ACCOUNT_TYPE_LABELS,
  can,
  computeBalanceSheet,
  formatMoney,
  monthLabel,
  round2,
  type BalanceSheetLine,
  type ProfitAndLossRow,
} from '@nexledger/shared';
import { ExpenseDonut, RevenueExpenseChart, VatChart } from '../components/charts';
import { PickerField } from '../components/fields';
import {
  AppBar,
  Badge,
  Card,
  EmptyState,
  NoAccess,
  Screen,
  SectionTitle,
  Segmented,
  Skeleton,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useProfitAndLoss, useTrialBalance, useVatSummary } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones } from '../theme';

type ReportTab = 'trial-balance' | 'pnl' | 'balance-sheet' | 'vat';

function Money({ value, currency, bold }: { value: number; currency: string; bold?: boolean }) {
  const zero = Math.abs(value) < 0.005;
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        fontSize: 12.5,
        fontWeight: bold ? '700' : '500',
        color: zero ? colors.faint : colors.ink,
        textAlign: 'right',
      }}
    >
      {zero ? '—' : formatMoney(value, currency)}
    </Text>
  );
}

function Tile({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: keyof typeof Feather.glyphMap;
  tone: keyof typeof tones;
}) {
  const t = tones[tone];
  return (
    <View style={styles.tile}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <Text style={[text.small, { fontWeight: '600', flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
          <Feather name={icon} size={13} color={t.fg} />
        </View>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 7, fontSize: 18, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 }}>
        {value}
      </Text>
      <Text style={[text.small, { fontSize: 10.5, marginTop: 3 }]} numberOfLines={2}>
        {hint}
      </Text>
    </View>
  );
}

export function ReportsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const canView = can(activeRole, 'view_reports');
  const currency = activeEntity?.base_currency ?? 'AED';

  const tbQuery = useTrialBalance(canView);
  const pnlQuery = useProfitAndLoss(canView);
  const vatQuery = useVatSummary(canView);

  const [tab, setTab] = useState<ReportTab>('trial-balance');
  const [pnlPeriod, setPnlPeriod] = useState('all');

  const tb = tbQuery.data ?? [];
  const pnl = pnlQuery.data ?? [];
  const vat = vatQuery.data ?? [];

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

  const allRevenue = round2(pnl.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0));
  const allExpenses = round2(pnl.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0));

  if (!canView) {
    return (
      <Screen>
        <AppBar title="Financial Reports" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="financial reports" />
      </Screen>
    );
  }

  const loading = tbQuery.isLoading || pnlQuery.isLoading || vatQuery.isLoading;

  const BalanceSection = ({
    title,
    total,
    lines,
    tone,
  }: {
    title: string;
    total: number;
    lines: BalanceSheetLine[];
    tone: keyof typeof tones;
  }) => {
    const t = tones[tone];
    return (
      <View style={styles.bsBox}>
        <View style={[styles.bsHead, { backgroundColor: t.bg, borderBottomColor: t.border }]}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: t.fg }}>{title}</Text>
          <Text style={{ fontSize: 13, fontWeight: '700', color: t.fg }}>{formatMoney(total, currency)}</Text>
        </View>
        {lines.length === 0 ? (
          <Text style={[text.small, { padding: 12 }]}>No balances in this section yet.</Text>
        ) : (
          lines.map((l) => (
            <View key={`${title}-${l.code}-${l.name}`} style={styles.bsRow}>
              <Text style={[text.mono, { width: 46, color: colors.muted, fontSize: 10.5 }]}>{l.code}</Text>
              <Text style={{ flex: 1, fontSize: 12.5, color: colors.ink }}>{l.name}</Text>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.ink }}>
                {formatMoney(l.amount, currency)}
              </Text>
            </View>
          ))
        )}
        <View style={[styles.bsRow, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>Total {title.toLowerCase()}</Text>
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }}>{formatMoney(total, currency)}</Text>
        </View>
      </View>
    );
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar title="Financial Reports" subtitle={activeEntity?.name ?? 'Entity'} onBack={() => navigation.goBack()} />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        Live statements in {currency}, computed from posted journal entries only.
      </Text>

      {/* At a glance */}
      <View style={styles.grid}>
        <Tile
          label="Trial balance"
          value={loading ? '…' : formatMoney(tbTotals.debit, currency)}
          hint={tbTotals.balanced ? 'Debits = Credits · balanced' : `Out of balance by ${formatMoney(Math.abs(tbTotals.diff), currency)}`}
          icon="layers"
          tone="teal"
        />
        <Tile
          label="Revenue (all)"
          value={loading ? '…' : formatMoney(allRevenue, currency)}
          hint={`${pnlMonths.length} active month${pnlMonths.length === 1 ? '' : 's'}`}
          icon="trending-up"
          tone="emerald"
        />
        <Tile
          label="Net profit (all)"
          value={loading ? '…' : formatMoney(round2(allRevenue - allExpenses), currency)}
          hint="Revenue less expenses"
          icon="percent"
          tone="indigo"
        />
        <Tile
          label="Net VAT position"
          value={loading ? '…' : formatMoney(vatTotals.net, currency)}
          hint={vatTotals.net >= 0 ? 'Payable to FTA' : 'Refundable / carried forward'}
          icon="shield"
          tone={vatTotals.net >= 0 ? 'amber' : 'teal'}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<ReportTab>
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Trial Balance', value: 'trial-balance' },
            { label: 'Profit & Loss', value: 'pnl' },
            { label: 'Balance Sheet', value: 'balance-sheet' },
            { label: 'VAT Return', value: 'vat' },
          ]}
        />
      </View>

      {/* ------------------------------ Trial balance ----------------------------- */}
      {tab === 'trial-balance' ? (
        <Card>
          <SectionTitle
            title="Trial Balance"
            subtitle={`All accounts in ${currency} · ${tb.length} accounts in the chart`}
            icon="layers"
            right={<Badge label={tbTotals.balanced ? 'Balanced' : 'Out of balance'} tone={tbTotals.balanced ? 'emerald' : 'rose'} />}
          />
          {tbQuery.isLoading ? (
            <Skeleton height={260} radius={14} />
          ) : (
            <View style={styles.table}>
              <View style={styles.thead}>
                <Text style={[styles.th, { width: 48, textAlign: 'left' }]}>Code</Text>
                <Text style={[styles.th, { flex: 1, textAlign: 'left' }]}>Account</Text>
                <Text style={[styles.th, { width: 82 }]}>Debit</Text>
                <Text style={[styles.th, { width: 82 }]}>Credit</Text>
                <Text style={[styles.th, { width: 86 }]}>Net</Text>
              </View>
              {tb.map((r) => (
                <View key={r.account_id} style={styles.tr}>
                  <Text style={[text.mono, { width: 48, fontWeight: '700', color: colors.ink, fontSize: 10.5 }]}>{r.code}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink }} numberOfLines={2}>
                      {r.account_name}
                    </Text>
                    <Text style={[text.small, { fontSize: 10 }]}>{ACCOUNT_TYPE_LABELS[r.account_type]}</Text>
                  </View>
                  <View style={{ width: 82 }}>
                    <Money value={r.total_debit} currency={currency} />
                  </View>
                  <View style={{ width: 82 }}>
                    <Money value={r.total_credit} currency={currency} />
                  </View>
                  <View style={{ width: 86 }}>
                    <Money value={r.net_balance} currency={currency} bold />
                  </View>
                </View>
              ))}
              <View style={[styles.tr, { backgroundColor: colors.surfaceMuted, borderBottomWidth: 0 }]}>
                <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>Totals ({currency})</Text>
                <View style={{ width: 82 }}>
                  <Text style={styles.totalCell}>{formatMoney(tbTotals.debit, currency, { compact: true })}</Text>
                </View>
                <View style={{ width: 82 }}>
                  <Text style={styles.totalCell}>{formatMoney(tbTotals.credit, currency, { compact: true })}</Text>
                </View>
                <View style={{ width: 86 }}>
                  <Text style={styles.totalCell}>{formatMoney(tbTotals.diff, currency, { compact: true })}</Text>
                </View>
              </View>
            </View>
          )}
          <Text style={[text.small, { marginTop: 10 }]}>
            Computed by view_trial_balance from entries with status posted. Debits and credits must always tie out.
          </Text>
        </Card>
      ) : null}

      {/* ---------------------------------- P&L ---------------------------------- */}
      {tab === 'pnl' ? (
        <View style={{ gap: spacing.md }}>
          <PickerField
            label="Period"
            value={pnlPeriod}
            onChange={setPnlPeriod}
            options={[
              { label: 'All periods', value: 'all' },
              ...pnlMonths.map((m) => ({ label: monthLabel(m), value: m })),
            ]}
            sheetTitle="P&L period"
            hint={`Showing ${pnlPeriod === 'all' ? 'all posted periods' : monthLabel(pnlPeriod)} · ${currency}`}
          />

          <Card>
            <SectionTitle title="Revenue vs expenses" subtitle={`Last six months in ${currency}`} icon="bar-chart-2" />
            {pnlQuery.isLoading ? <Skeleton height={190} radius={14} /> : <RevenueExpenseChart rows={pnl} currency={currency} />}
          </Card>

          <Card>
            <SectionTitle title="Expense mix" subtitle="Share of total expenses by account" icon="pie-chart" />
            {pnlQuery.isLoading ? <Skeleton height={150} radius={14} /> : <ExpenseDonut rows={pnl} currency={currency} />}
          </Card>

          <Card>
            <SectionTitle
              title="Profit & Loss Statement"
              subtitle={`${pnlPeriod === 'all' ? 'All posted periods combined' : monthLabel(pnlPeriod)} · ${currency}`}
              icon="file-text"
            />
            {pnlQuery.isLoading ? (
              <Skeleton height={240} radius={14} />
            ) : (
              <View style={{ gap: spacing.lg }}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <View style={[styles.plIcon, { backgroundColor: tones.emerald.bg }]}>
                      <Feather name="trending-up" size={14} color={tones.emerald.fg} />
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>Revenue</Text>
                  </View>
                  <View style={styles.table}>
                    {pnlSummary.revenueRows.length === 0 ? (
                      <Text style={[text.small, { padding: 12 }]}>No revenue posted in this period.</Text>
                    ) : (
                      pnlSummary.revenueRows.map((r) => (
                        <View key={r.code} style={styles.plRow}>
                          <Text style={[text.mono, { width: 48, color: colors.muted, fontSize: 10.5 }]}>{r.code}</Text>
                          <Text style={{ flex: 1, fontSize: 12.5, color: colors.ink }}>{r.account_name}</Text>
                          <Money value={r.amount_base} currency={currency} />
                        </View>
                      ))
                    )}
                    <View style={[styles.plRow, { backgroundColor: colors.surfaceMuted }]}>
                      <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>Total revenue</Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.successText }}>
                        {formatMoney(pnlSummary.revenue, currency)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <View style={[styles.plIcon, { backgroundColor: tones.rose.bg }]}>
                      <Feather name="trending-down" size={14} color={tones.rose.fg} />
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>Expenses</Text>
                  </View>
                  <View style={styles.table}>
                    {pnlSummary.expenseRows.length === 0 ? (
                      <Text style={[text.small, { padding: 12 }]}>No expenses posted in this period.</Text>
                    ) : (
                      pnlSummary.expenseRows.map((r) => (
                        <View key={r.code} style={styles.plRow}>
                          <Text style={[text.mono, { width: 48, color: colors.muted, fontSize: 10.5 }]}>{r.code}</Text>
                          <Text style={{ flex: 1, fontSize: 12.5, color: colors.ink }}>{r.account_name}</Text>
                          <Money value={r.amount_base} currency={currency} />
                        </View>
                      ))
                    )}
                    <View style={[styles.plRow, { backgroundColor: colors.surfaceMuted }]}>
                      <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>Total expenses</Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.dangerText }}>
                        {formatMoney(pnlSummary.expenses, currency)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.netBox,
                    {
                      backgroundColor: pnlSummary.netProfit >= 0 ? tones.emerald.bg : tones.rose.bg,
                      borderColor: pnlSummary.netProfit >= 0 ? tones.emerald.border : tones.rose.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[text.overline, { fontSize: 10 }]}>Net profit</Text>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={{
                        marginTop: 3,
                        fontSize: 22,
                        fontWeight: '700',
                        color: pnlSummary.netProfit >= 0 ? colors.successText : colors.dangerText,
                        letterSpacing: -0.5,
                      }}
                    >
                      {formatMoney(pnlSummary.netProfit, currency)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[text.overline, { fontSize: 10 }]}>Net margin</Text>
                    <Text style={{ marginTop: 3, fontSize: 17, fontWeight: '700', color: colors.ink }}>
                      {pnlSummary.margin.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </Card>
        </View>
      ) : null}

      {/* ------------------------------ Balance sheet ----------------------------- */}
      {tab === 'balance-sheet' ? (
        <Card>
          <SectionTitle
            title="Balance Sheet"
            subtitle={`Assets, liabilities and equity as of today · ${currency}`}
            icon="flag"
            right={
              <Badge
                label={balanceSheet.balanced ? 'Balanced' : 'Check failed'}
                tone={balanceSheet.balanced ? 'emerald' : 'rose'}
              />
            }
          />
          {tbQuery.isLoading ? (
            <Skeleton height={280} radius={14} />
          ) : (
            <View style={{ gap: spacing.md }}>
              <BalanceSection title="Assets" total={balanceSheet.totalAssets} lines={balanceSheet.assets} tone="teal" />
              <BalanceSection title="Liabilities" total={balanceSheet.totalLiabilities} lines={balanceSheet.liabilities} tone="amber" />
              <BalanceSection title="Equity" total={balanceSheet.totalEquity} lines={balanceSheet.equity} tone="indigo" />
              <View style={styles.totalBox}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: colors.ink }}>
                  Total liabilities &amp; equity
                </Text>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>
                  {formatMoney(balanceSheet.totalLiabilitiesAndEquity, currency)}
                </Text>
              </View>
            </View>
          )}
          <Text style={[text.small, { marginTop: spacing.md }]}>
            Current-period earnings ({formatMoney(balanceSheet.currentEarnings, currency)}) are revenue less expenses from
            all posted entries, added to equity so the statement balances.
          </Text>
        </Card>
      ) : null}

      {/* ---------------------------------- VAT ---------------------------------- */}
      {tab === 'vat' ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={[styles.vatTile, { flex: 1 }]}>
              <Text style={[text.small, { fontSize: 10.5 }]} numberOfLines={2}>
                Output VAT payable (on sales)
              </Text>
              <Text style={styles.vatValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatMoney(vatTotals.output, currency)}
              </Text>
            </View>
            <View style={[styles.vatTile, { flex: 1 }]}>
              <Text style={[text.small, { fontSize: 10.5 }]} numberOfLines={2}>
                Input VAT recoverable (on expenses)
              </Text>
              <Text style={styles.vatValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatMoney(vatTotals.input, currency)}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.netBox,
              {
                backgroundColor: vatTotals.net >= 0 ? tones.amber.bg : tones.emerald.bg,
                borderColor: vatTotals.net >= 0 ? tones.amber.border : tones.emerald.border,
              },
            ]}
          >
            <View>
              <Text style={[text.overline, { fontSize: 10 }]}>
                Net VAT {vatTotals.net >= 0 ? 'due to FTA' : 'refundable'}
              </Text>
              <Text
                style={{
                  marginTop: 3,
                  fontSize: 22,
                  fontWeight: '700',
                  color: vatTotals.net >= 0 ? colors.warningText : colors.successText,
                }}
              >
                {formatMoney(vatTotals.net, currency)}
              </Text>
            </View>
            <Feather name="shield" size={24} color={vatTotals.net >= 0 ? colors.warning : colors.success} />
          </View>

          <Card>
            <SectionTitle title="Output vs input VAT by month" subtitle="UAE standard rate 5% · last six periods" icon="bar-chart-2" />
            {vatQuery.isLoading ? <Skeleton height={170} radius={14} /> : <VatChart rows={vat} />}
          </Card>

          <Card>
            <SectionTitle title="VAT Return Summary" subtitle="Monthly VAT position from view_vat_summary" icon="file-text" />
            {vatQuery.isLoading ? (
              <Skeleton height={160} radius={14} />
            ) : vat.length === 0 ? (
              <EmptyState
                icon="shield"
                title="No VAT activity yet"
                description="Post a client invoice or approve a VAT-inclusive expense claim to see VAT returns."
              />
            ) : (
              <>
                {vat.map((r) => (
                  <View key={r.vat_period} style={styles.vatRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{monthLabel(r.vat_period)}</Text>
                      <Text style={[text.small, { fontSize: 10.5, marginTop: 2 }]}>
                        Out {formatMoney(r.output_vat_payable, currency, { compact: true })} · In{' '}
                        {formatMoney(r.input_vat_recoverable, currency, { compact: true })}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>
                        {formatMoney(r.net_vat_due, currency)}
                      </Text>
                      <Badge
                        label={r.net_vat_due > 0 ? 'Payable' : r.net_vat_due < 0 ? 'Refundable' : 'Nil'}
                        tone={r.net_vat_due > 0 ? 'amber' : r.net_vat_due < 0 ? 'emerald' : 'slate'}
                        size="sm"
                      />
                    </View>
                  </View>
                ))}
                <View style={styles.totalBox}>
                  <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>All periods</Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }}>
                    {formatMoney(vatTotals.net, currency)}
                  </Text>
                </View>
              </>
            )}
            <Text style={[text.small, { marginTop: 10 }]}>
              Management information for UAE VAT returns, normally filed monthly or quarterly. Confirm treatment with your
              tax advisor before filing.
            </Text>
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  table: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  thead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: { fontSize: 9, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, textAlign: 'right' },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  totalCell: { fontSize: 11, fontWeight: '700', color: colors.ink, textAlign: 'right' },
  plIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  plRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  netBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  bsBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  bsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  bsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  totalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  vatTile: {
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  vatValue: { marginTop: 6, fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  vatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
});
