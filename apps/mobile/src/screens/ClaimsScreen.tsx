import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  can,
  CLAIM_STATUSES,
  formatMoney,
  round2,
  type ClaimStatus,
  type ExpenseClaim,
} from '@nexledger/shared';
import { TopBar } from '../components/TopBar';
import {
  Avatar,
  ClaimStatusBadge,
  CLAIM_STATUS_META,
  EmptyState,
  ErrorState,
  PageHeading,
  Screen,
  Segmented,
  Skeleton,
  StatCard,
  text,
  type IconName,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { formatDate } from '../lib/format';
import { useClaims, useProfiles, useProjects } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones } from '../theme';

type Filter = 'all' | ClaimStatus;

const FILTER_TONES: Record<ClaimStatus, 'amber' | 'emerald' | 'sky' | 'rose' | 'slate'> = {
  draft: 'slate',
  submitted: 'amber',
  approved: 'emerald',
  paid: 'sky',
  rejected: 'rose',
};

export function ClaimsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity, auth } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const claimsQuery = useClaims();
  const profilesQuery = useProfiles();
  const projectsQuery = useProjects();
  const [statusFilter, setStatusFilter] = useState<Filter>('all');

  const allClaims = claimsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  const currency = activeEntity?.base_currency ?? 'AED';
  const isStaff = activeRole === 'field_staff';
  const userId = auth?.profile.id;
  const canSubmit = can(activeRole, 'submit_claims');

  const claims = useMemo(
    () => (isStaff ? allClaims.filter((c) => c.submitted_by === userId) : allClaims),
    [allClaims, isStaff, userId],
  );
  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'Team member';
  const projectName = (id?: string | null) => projects.find((p) => p.id === id)?.name ?? null;

  const stats = useMemo(() => {
    const submitted = claims.filter((c) => c.status === 'submitted');
    const approved = claims.filter((c) => c.status === 'approved');
    const paid = claims.filter((c) => c.status === 'paid');
    const sum = (list: ExpenseClaim[]) => round2(list.reduce((s, c) => s + c.gross_amount * c.exchange_rate, 0));
    return {
      count: claims.length,
      submittedCount: submitted.length,
      submittedValue: sum(submitted),
      approvedCount: approved.length,
      approvedValue: sum(approved),
      paidValue: sum(paid),
    };
  }, [claims]);

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: claims.length };
    for (const s of CLAIM_STATUSES) out[s] = claims.filter((c) => c.status === s).length;
    return out;
  }, [claims]);

  const filterOptions: Array<{ label: string; value: Filter; count: number }> = [
    { label: 'All', value: 'all', count: counts.all ?? 0 },
    ...CLAIM_STATUSES.filter((s) => s !== 'draft' || !isStaff).map((s) => ({
      label: s === 'submitted' ? 'Pending' : s.charAt(0).toUpperCase() + s.slice(1),
      value: s as Filter,
      count: counts[s] ?? 0,
    })),
  ];

  const filtered = statusFilter === 'all' ? claims : claims.filter((c) => c.status === statusFilter);
  const loading = claimsQuery.isLoading;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar />
      <PageHeading
        overline={isStaff ? 'My workspace' : 'Finance'}
        title={isStaff ? 'My Expense Claims' : 'Expense Claims'}
        description={
          isStaff
            ? 'Submit receipts and track your reimbursements from submission to payout.'
            : 'Field expense claims across projects, with live approval and reimbursement status.'
        }
        right={
          canSubmit ? (
            <Pressable
              onPress={() => navigation.navigate('ClaimForm')}
              style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}
            >
              <Feather name="plus" size={20} color="#ffffff" />
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.grid}>
        <StatCard
          label={isStaff ? 'My claims' : 'Total claims'}
          value={String(stats.count)}
          icon="file-text"
          tone="slate"
          loading={loading}
          hint={`${stats.submittedCount} pending · ${counts.rejected ?? 0} rejected`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Pending approval"
          value={formatMoney(stats.submittedValue, currency)}
          icon="clock"
          tone="amber"
          loading={loading}
          hint={`${stats.submittedCount} submitted claim${stats.submittedCount === 1 ? '' : 's'}`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Approved — unpaid"
          value={formatMoney(stats.approvedValue, currency)}
          icon="credit-card"
          tone="sky"
          loading={loading}
          hint={`${stats.approvedCount} approved, already in the ledger`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Reimbursed to date"
          value={formatMoney(stats.paidValue, currency)}
          icon="check-circle"
          tone="teal"
          loading={loading}
          hint="Settled staff payables"
          style={{ flexBasis: '47%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented options={filterOptions} value={statusFilter} onChange={setStatusFilter} />
      </View>

      {claimsQuery.isError ? (
        <ErrorState message={claimsQuery.error instanceof Error ? claimsQuery.error.message : undefined} onRetry={() => void claimsQuery.refetch()} />
      ) : loading ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={112} radius={20} />
          ))}
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="file-text"
          title={statusFilter === 'all' ? 'No expense claims yet' : 'No claims match this filter'}
          description={
            statusFilter === 'all'
              ? 'Submit a claim with its receipt to start the approval workflow.'
              : 'Try another status to see more claims.'
          }
          actionLabel={statusFilter === 'all' && canSubmit ? 'Submit expense claim' : undefined}
          onAction={statusFilter === 'all' && canSubmit ? () => navigation.navigate('ClaimForm') : undefined}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((claim) => (
            <ClaimCard
              key={claim.id}
              claim={claim}
              currency={currency}
              staffName={isStaff ? null : profileName(claim.submitted_by)}
              projectName={projectName(claim.project_id)}
              onPress={() => navigation.navigate('ClaimDetail', { claimId: claim.id })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

export function ClaimCard({
  claim,
  currency,
  staffName,
  projectName,
  onPress,
}: {
  claim: ExpenseClaim;
  currency: string;
  staffName?: string | null;
  projectName?: string | null;
  onPress?: () => void;
}) {
  const meta = CLAIM_STATUS_META[claim.status];
  const tone = tones[FILTER_TONES[claim.status]];
  const icon = meta.icon as IconName;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { borderColor: '#99f6e4', backgroundColor: '#fbfefe' }]}
    >
      <View style={{ flexDirection: 'row', gap: 11 }}>
        <View style={[styles.iconTile, { backgroundColor: tone.bg }]}>
          <Feather name={icon} size={17} color={tone.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.ink, letterSpacing: -0.1 }}>
            {claim.title}
          </Text>
          <Text numberOfLines={1} style={[text.small, { marginTop: 2 }]}>
            {claim.merchant_name || 'No merchant'} · {formatDate(claim.expense_date)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.ink }}>
            {formatMoney(claim.gross_amount, claim.currency)}
          </Text>
          {claim.currency !== currency ? (
            <Text style={[text.small, { fontSize: 10.5, marginTop: 1 }]}>
              ≈ {formatMoney(round2(claim.gross_amount * claim.exchange_rate), currency)}
            </Text>
          ) : (
            <Text style={[text.small, { fontSize: 10.5, marginTop: 1 }]}>incl. VAT {formatMoney(claim.vat_amount, claim.currency, { compact: true })}</Text>
          )}
        </View>
      </View>

      <View style={styles.cardFooter}>
        {staffName ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <Avatar name={staffName} size={22} />
            <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '600', color: colors.inkSoft, maxWidth: 110 }}>
              {staffName}
            </Text>
          </View>
        ) : projectName ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
            <Feather name="briefcase" size={11} color={colors.muted} />
            <Text numberOfLines={1} style={{ fontSize: 11.5, color: colors.muted, maxWidth: 130 }}>
              {projectName}
            </Text>
          </View>
        ) : <View />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {claim.receipt_path ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Feather name="paperclip" size={11} color={colors.primary} />
              <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.primary }}>Receipt</Text>
            </View>
          ) : null}
          {claim.journal_entry_id ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Feather name="check-circle" size={11} color={colors.success} />
              <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.successText }}>Posted</Text>
            </View>
          ) : null}
          <ClaimStatusBadge status={claim.status} size="sm" />
        </View>
      </View>
      {claim.status === 'rejected' && claim.rejection_reason ? (
        <View style={styles.rejectNote}>
          <Text style={{ fontSize: 11.5, lineHeight: 16, color: colors.dangerText }}>
            <Text style={{ fontWeight: '700' }}>Rejected: </Text>
            {claim.rejection_reason}
          </Text>
        </View>
      ) : null}
    </Pressable>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
  },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  rejectNote: {
    marginTop: 8,
    padding: 9,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
});
