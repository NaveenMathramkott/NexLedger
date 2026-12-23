import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPE_ORDER,
  can,
  formatMoney,
  round2,
  type AccountType,
  type TrialBalanceRow,
} from '@nexledger/shared';
import { AppBar, Card, ErrorState, Screen, SectionTitle, Skeleton, StatCard, text, type IconName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useAccounts, useTrialBalance } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones, type Tone } from '../theme';

const TYPE_META: Record<AccountType, { icon: IconName; tone: Tone; blurb: string }> = {
  asset: { icon: 'credit-card', tone: 'teal', blurb: 'What the entity owns — bank, receivables and recoverable input VAT.' },
  liability: { icon: 'layers', tone: 'amber', blurb: 'What the entity owes — staff reimbursements, suppliers and output VAT.' },
  equity: { icon: 'flag', tone: 'indigo', blurb: 'Owner capital and retained earnings.' },
  revenue: { icon: 'trending-up', tone: 'emerald', blurb: 'Income earned from client campaigns and projects.' },
  expense: { icon: 'trending-down', tone: 'rose', blurb: 'Costs incurred in delivering activations, including field wages and travel.' },
};

function prettyTag(tag?: string | null) {
  if (!tag) return null;
  return tag.replace(/_/g, ' ').toLowerCase();
}

export function AccountsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const accountsQuery = useAccounts();
  const tbQuery = useTrialBalance();

  const currency = activeEntity?.base_currency ?? 'AED';
  const canManage = can(activeRole, 'manage_accounts');
  const accounts = accountsQuery.data ?? [];
  const tb = tbQuery.data ?? [];
  const loading = accountsQuery.isLoading || tbQuery.isLoading;

  const tbByAccount = useMemo(() => new Map(tb.map((r) => [r.account_id, r])), [tb]);

  const grouped = useMemo(() => {
    const map = new Map<AccountType, typeof accounts>();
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
      round2(tb.filter((r) => r.account_type === type).reduce((s, r) => s + sign * (r.net_balance as number), 0));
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
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar
        title="Chart of Accounts"
        subtitle={`${accounts.length} accounts · ${activeEntity?.name ?? 'Entity'}`}
        onBack={() => navigation.goBack()}
        right={
          canManage ? (
            <Pressable
              onPress={() => navigation.navigate('NewAccount')}
              style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
            >
              <Feather name="plus" size={14} color="#ffffff" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>New</Text>
            </Pressable>
          ) : undefined
        }
      />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        The ledger structure for {activeEntity?.name ?? 'this entity'}, with live balances from posted journal entries.
      </Text>

      <View style={styles.grid}>
        <StatCard label="Assets" value={formatMoney(totals.assets, currency)} icon="credit-card" tone="teal" loading={loading} hint="Total debit balances" style={{ flexBasis: '47%' }} />
        <StatCard label="Liabilities" value={formatMoney(totals.liabilities, currency)} icon="layers" tone="amber" loading={loading} hint="Total credit balances" style={{ flexBasis: '47%' }} />
        <StatCard label="Equity" value={formatMoney(totals.equity, currency)} icon="flag" tone="indigo" loading={loading} hint="Owner capital" style={{ flexBasis: '47%' }} />
        <StatCard label="Revenue" value={formatMoney(totals.revenue, currency)} icon="trending-up" tone="emerald" loading={loading} hint="All posted periods" style={{ flexBasis: '47%' }} />
        <StatCard label="Expenses" value={formatMoney(totals.expenses, currency)} icon="trending-down" tone="rose" loading={loading} hint="All posted periods" style={{ flexBasis: '100%' }} />
      </View>

      {!canManage ? (
        <View style={[styles.readOnly, { marginTop: spacing.md }]}>
          <Feather name="lock" size={13} color={colors.muted} />
          <Text style={[text.small, { flex: 1 }]}>
            Read-only access. Owners and Finance Admins can add new accounts.
          </Text>
        </View>
      ) : null}

      {accountsQuery.isError ? (
        <View style={{ marginTop: spacing.md }}>
          <ErrorState
            message={accountsQuery.error instanceof Error ? accountsQuery.error.message : undefined}
            onRetry={() => void accountsQuery.refetch()}
          />
        </View>
      ) : loading ? (
        <View style={{ gap: 12, marginTop: spacing.md }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={160} radius={20} />
          ))}
        </View>
      ) : (
        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          {ACCOUNT_TYPE_ORDER.map((type) => {
            const list = grouped.get(type) ?? [];
            const meta = TYPE_META[type];
            const tone = tones[meta.tone];
            return (
              <Card key={type}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11, marginBottom: spacing.md }}>
                  <View style={[styles.typeIcon, { backgroundColor: tone.bg }]}>
                    <Feather name={meta.icon} size={17} color={tone.fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink }}>{ACCOUNT_TYPE_LABELS[type]}</Text>
                    <Text style={[text.small, { marginTop: 2 }]}>{meta.blurb}</Text>
                  </View>
                  <View style={styles.countBadge}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.slateText }}>
                      {list.length}
                    </Text>
                  </View>
                </View>

                {list.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={text.small}>No accounts of this type yet.</Text>
                  </View>
                ) : (
                  <View style={styles.table}>
                    {list.map((a, idx) => {
                      const row = tbByAccount.get(a.id);
                      const zero = !row || (row.total_debit === 0 && row.total_credit === 0);
                      return (
                        <View key={a.id} style={[styles.row, idx === list.length - 1 && { borderBottomWidth: 0 }]}>
                          <View style={styles.codeTile}>
                            <Text style={[text.mono, { fontWeight: '700', color: colors.ink, fontSize: 11 }]}>{a.code}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>{a.name}</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                              {a.system_tag ? (
                                <Text style={styles.tag}>{prettyTag(a.system_tag)}</Text>
                              ) : null}
                              <Text style={[text.small, { fontSize: 10 }]}>{a.is_active ? 'Active' : 'Archived'}</Text>
                              {row && (row.total_debit > 0 || row.total_credit > 0) ? (
                                <Text style={[text.small, { fontSize: 10 }]}>
                                  Dr {formatMoney(row.total_debit, currency, { compact: true })} · Cr{' '}
                                  {formatMoney(row.total_credit, currency, { compact: true })}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={[styles.balance, { color: zero ? colors.faint : colors.ink }]}
                          >
                            {zero ? '—' : netBalanceLabel(row)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  readOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  typeIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  countBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.slateSoft,
  },
  emptyBox: {
    paddingVertical: 18,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
  },
  table: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  codeTile: {
    minWidth: 46,
    height: 30,
    paddingHorizontal: 6,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  tag: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: colors.muted,
    backgroundColor: colors.slateSoft,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  balance: { fontSize: 12.5, fontWeight: '700', maxWidth: 118, textAlign: 'right' },
});
