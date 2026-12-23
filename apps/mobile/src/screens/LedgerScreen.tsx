import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  can,
  formatMoney,
  formatRate,
  monthStart,
  round2,
  type JournalEntry,
  type JournalStatus,
} from '@nexledger/shared';
import { TopBar } from '../components/TopBar';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  JournalStatusBadge,
  NoAccess,
  PageHeading,
  Screen,
  Segmented,
  Skeleton,
  StatCard,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { formatDate, formatDateTime } from '../lib/format';
import { useAccounts, useJournals, useProfiles } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing } from '../theme';

type StatusFilter = 'all' | JournalStatus;

function referenceLabel(type?: string | null): string {
  switch (type) {
    case 'EXPENSE_CLAIM':
      return 'Auto-posted from approved expense claim';
    case 'SALES_INVOICE':
      return 'Client invoice';
    case 'PAYROLL':
      return 'Payroll';
    case 'CAPITAL':
      return 'Owner capital';
    case 'MANUAL':
      return 'Manual journal entry';
    default:
      return type ? type.replace(/_/g, ' ').toLowerCase() : 'Manual journal entry';
  }
}

export function LedgerScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const canView = can(activeRole, 'view_ledger');
  const canManage = can(activeRole, 'manage_ledger');

  const journalsQuery = useJournals(canView);
  const accountsQuery = useAccounts(canView);
  const profilesQuery = useProfiles();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<JournalEntry | null>(null);

  const currency = activeEntity?.base_currency ?? 'AED';
  const entries = journalsQuery.data?.entries ?? [];
  const lines = journalsQuery.data?.lines ?? [];
  const accounts = accountsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];

  const stats = useMemo(() => {
    const posted = entries.filter((e) => e.status === 'posted');
    const postedIds = new Set(posted.map((e) => e.id));
    const postedLines = lines.filter((l) => postedIds.has(l.journal_entry_id));
    const debit = round2(postedLines.reduce((s, l) => s + l.debit_base, 0));
    const credit = round2(postedLines.reduce((s, l) => s + l.credit_base, 0));
    const month = monthStart(new Date().toISOString());
    const monthCount = posted.filter((e) => e.entry_date.slice(0, 7) === month.slice(0, 7)).length;
    const autoPosted = entries.filter((e) => e.reference_type === 'EXPENSE_CLAIM').length;
    return { postedCount: posted.length, debit, credit, monthCount, autoPosted };
  }, [entries, lines]);

  const filtered = useMemo(() => {
    const byStatus = statusFilter === 'all' ? entries : entries.filter((e) => e.status === statusFilter);
    const q = search.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter((e) => `${e.entry_number} ${e.description} ${e.reference_type ?? ''}`.toLowerCase().includes(q));
  }, [entries, search, statusFilter]);

  const lineTotal = (entryId: string) =>
    round2(lines.filter((l) => l.journal_entry_id === entryId).reduce((s, l) => s + l.debit_base, 0));
  const lineCount = (entryId: string) => lines.filter((l) => l.journal_entry_id === entryId).length;

  if (!canView) {
    return (
      <Screen>
        <TopBar />
        <NoAccess role={activeRole} resource="the General Ledger" />
      </Screen>
    );
  }

  const loading = journalsQuery.isLoading;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar />
      <PageHeading
        overline="Finance"
        title="General Ledger"
        description="Every posted journal entry in this entity, in base currency. Approved expense claims appear here automatically."
        right={
          canManage ? (
            <Pressable
              onPress={() => navigation.navigate('NewJournal')}
              style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}
            >
              <Feather name="plus" size={20} color="#ffffff" />
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.grid}>
        <StatCard
          label="Posted entries"
          value={String(stats.postedCount)}
          icon="book-open"
          tone="teal"
          loading={loading}
          hint={`${stats.monthCount} dated this month`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Total debits (posted)"
          value={formatMoney(stats.debit, currency)}
          icon="layers"
          tone="indigo"
          loading={loading}
          hint="Converted to base currency"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Total credits (posted)"
          value={formatMoney(stats.credit, currency)}
          icon="check-circle"
          tone={Math.abs(stats.debit - stats.credit) < 0.01 ? 'sky' : 'rose'}
          loading={loading}
          hint={Math.abs(stats.debit - stats.credit) < 0.01 ? 'Books are balanced' : 'Out of balance'}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Auto-posted from claims"
          value={String(stats.autoPosted)}
          icon="zap"
          tone="amber"
          loading={loading}
          hint="Created on approval"
          style={{ flexBasis: '47%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<StatusFilter>
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: 'All', value: 'all', count: entries.length },
            { label: 'Posted', value: 'posted', count: entries.filter((e) => e.status === 'posted').length },
            { label: 'Draft', value: 'draft', count: entries.filter((e) => e.status === 'draft').length },
            { label: 'Void', value: 'void', count: entries.filter((e) => e.status === 'void').length },
          ]}
        />
      </View>

      <View style={{ marginBottom: spacing.md }}>
        <View style={styles.searchWrap}>
          <Feather name="search" size={15} color={colors.muted} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search entries, numbers, descriptions…"
            autoCapitalize="none"
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Feather name="x" size={15} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {journalsQuery.isError ? (
        <ErrorState
          message={journalsQuery.error instanceof Error ? journalsQuery.error.message : undefined}
          onRetry={() => void journalsQuery.refetch()}
        />
      ) : loading ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={108} radius={20} />
          ))}
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="book-open"
          title={entries.length === 0 ? 'No journal entries yet' : 'No entries match these filters'}
          description={
            entries.length === 0
              ? canManage
                ? 'Post a manual journal or approve an expense claim to see entries here.'
                : 'Approved expense claims will appear here automatically.'
              : 'Try another status or clear your search.'
          }
          actionLabel={entries.length === 0 && canManage ? 'New journal entry' : undefined}
          onAction={entries.length === 0 && canManage ? () => navigation.navigate('NewJournal') : undefined}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((entry) => {
            const isAuto = entry.reference_type === 'EXPENSE_CLAIM';
            const foreign = entry.currency !== currency;
            return (
              <Pressable
                key={entry.id}
                onPress={() => setSelected(entry)}
                style={({ pressed }) => [styles.card, pressed && { borderColor: '#99f6e4', backgroundColor: '#fbfefe' }]}
              >
                <View style={{ flexDirection: 'row', gap: 11 }}>
                  <View style={[styles.iconTile, isAuto && { backgroundColor: colors.primarySoft }]}>
                    <Feather name={isAuto ? 'zap' : 'book-open'} size={16} color={isAuto ? colors.primary : colors.indigoText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={2} style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink, lineHeight: 18 }}>
                      {entry.description}
                    </Text>
                    <Text style={[text.mono, { marginTop: 3, fontSize: 10.5 }]} numberOfLines={1}>
                      {entry.entry_number}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
                      {formatMoney(lineTotal(entry.id), currency)}
                    </Text>
                    <Text style={[text.small, { fontSize: 10.5, marginTop: 1 }]}>
                      {lineCount(entry.id)} lines
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                    <JournalStatusBadge status={entry.status} size="sm" />
                    <Badge
                      label={isAuto ? 'Auto · Expense claim' : referenceLabel(entry.reference_type)}
                      tone={isAuto ? 'teal' : 'slate'}
                      size="sm"
                    />
                    <Text style={[text.small, { fontSize: 10.5 }]}>
                      {formatDate(entry.entry_date)}
                      {foreign ? ` · ${entry.currency} @ ${formatRate(entry.exchange_rate)}` : ''}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={colors.faint} />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <JournalDetailSheet
        entry={selected}
        lines={lines.filter((l) => selected && l.journal_entry_id === selected.id)}
        accounts={accounts}
        profiles={profiles}
        baseCurrency={currency}
        onClose={() => setSelected(null)}
      />
    </Screen>
  );
}

function JournalDetailSheet({
  entry,
  lines,
  accounts,
  profiles,
  baseCurrency,
  onClose,
}: {
  entry: JournalEntry | null;
  lines: Array<{ id: string; account_id: string; description?: string | null; debit_base: number; credit_base: number }>;
  accounts: Array<{ id: string; code: string; name: string }>;
  profiles: Array<{ id: string; full_name: string }>;
  baseCurrency: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  if (!entry) return null;
  const accountLabel = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    return a ? `${a.code} · ${a.name}` : 'Unknown account';
  };
  const author = profiles.find((p) => p.id === entry.created_by);
  const totalDebit = lines.reduce((s, l) => s + l.debit_base, 0);
  const totalCredit = lines.reduce((s, l) => s + l.credit_base, 0);
  const foreign = entry.currency !== baseCurrency;
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <JournalStatusBadge status={entry.status} />
                <Text style={[text.mono, { color: colors.muted }]}>{entry.entry_number}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
                <Feather name="x" size={17} color={colors.inkSoft} />
              </Pressable>
            </View>
            <Text style={{ marginTop: spacing.sm, fontSize: 19, fontWeight: '700', color: colors.ink, letterSpacing: -0.3, lineHeight: 25 }}>
              {entry.description}
            </Text>
            <Text style={[text.small, { marginTop: 3 }]}>{referenceLabel(entry.reference_type)}</Text>

            <View style={{ flexDirection: 'row', gap: 12, marginTop: spacing.lg }}>
              <View style={{ flex: 1 }}>
                <Text style={[text.small, { fontSize: 10.5 }]}>Entry date</Text>
                <Text style={[text.strong, { fontSize: 13, marginTop: 2 }]}>{formatDate(entry.entry_date)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[text.small, { fontSize: 10.5 }]}>Posted by</Text>
                <Text style={[text.strong, { fontSize: 13, marginTop: 2 }]} numberOfLines={1}>
                  {author?.full_name ?? 'System / trigger'}
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 12 }}>
              <Text style={[text.small, { fontSize: 10.5 }]}>Transaction currency</Text>
              <Text style={[text.strong, { fontSize: 13, marginTop: 2 }]}>
                {entry.currency}
                {foreign ? ` · 1 ${entry.currency} = ${formatRate(entry.exchange_rate)} ${baseCurrency}` : ' · base currency'}
              </Text>
            </View>

            <Text style={[text.overline, { marginTop: spacing.lg, marginBottom: 8 }]}>Journal lines</Text>
            <View style={styles.ledgerBox}>
              <View style={styles.ledgerHead}>
                <Text style={[styles.headCell, { flex: 1, textAlign: 'left' }]}>Account &amp; narration</Text>
                <Text style={[styles.headCell, { width: 88 }]}>Debit ({baseCurrency})</Text>
                <Text style={[styles.headCell, { width: 88 }]}>Credit ({baseCurrency})</Text>
              </View>
              {lines.map((l) => (
                <View key={l.id} style={styles.ledgerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.ink }}>{accountLabel(l.account_id)}</Text>
                    {l.description ? (
                      <Text style={[text.small, { fontSize: 10.5, marginTop: 2 }]}>{l.description}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.amountCell}>{l.debit_base > 0 ? formatMoney(l.debit_base, baseCurrency) : '—'}</Text>
                  <Text style={styles.amountCell}>{l.credit_base > 0 ? formatMoney(l.credit_base, baseCurrency) : '—'}</Text>
                </View>
              ))}
              <View style={[styles.ledgerRow, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink }}>Totals</Text>
                <Text style={[styles.amountCell, { fontWeight: '700', color: colors.ink }]}>{formatMoney(totalDebit, baseCurrency)}</Text>
                <Text style={[styles.amountCell, { fontWeight: '700', color: colors.ink }]}>{formatMoney(totalCredit, baseCurrency)}</Text>
              </View>
            </View>
            <Text style={[text.small, { marginTop: 8 }]}>
              {balanced ? 'Entry is balanced — debits equal credits.' : 'Warning: entry lines do not balance.'}
              {foreign ? ' Line amounts shown converted to base currency using the entry exchange rate.' : ''}
            </Text>
            <Text style={[text.small, { marginTop: 10, fontSize: 10.5 }]}>Created {formatDateTime(entry.created_at)}</Text>
          </ScrollView>
          <Button title="Close" variant="outline" fullWidth onPress={onClose} style={{ marginTop: spacing.md }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  newBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 44, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
  },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.indigoSoft,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    maxHeight: '90%',
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 12 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledgerBox: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  ledgerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headCell: { fontSize: 9.5, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4, textAlign: 'right' },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  amountCell: { width: 88, textAlign: 'right', fontSize: 11.5, color: colors.inkSoft, fontWeight: '500' },
});
