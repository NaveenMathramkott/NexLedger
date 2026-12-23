import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { can, formatMoney, round2, type ExpenseClaim } from '@nexledger/shared';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { RejectClaimModal } from '../components/RejectClaimModal';
import { TopBar } from '../components/TopBar';
import {
  Avatar,
  Button,
  ClaimStatusBadge,
  EmptyState,
  ErrorState,
  Input,
  NoAccess,
  PageHeading,
  Screen,
  Segmented,
  Skeleton,
  StatCard,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDate, relativeTime } from '../lib/format';
import { useClaims, useInvalidateAll, useProfiles, useProjects } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing } from '../theme';

type TabKey = 'pending' | 'reviewed' | 'all';

export function ApprovalsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity, activeEntityId, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const { refreshing, onRefresh } = useRefresh();

  const claimsQuery = useClaims(can(activeRole, 'review_claims'));
  const profilesQuery = useProfiles();
  const projectsQuery = useProjects();

  const [tab, setTab] = useState<TabKey>('pending');
  const [search, setSearch] = useState('');
  const [rejectClaim, setRejectClaim] = useState<ExpenseClaim | null>(null);
  const [confirm, setConfirm] = useState<{ claim: ExpenseClaim; action: 'approve' | 'pay' } | null>(null);
  const [busy, setBusy] = useState(false);

  const claims = claimsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const currency = activeEntity?.base_currency ?? 'AED';
  const canPay = can(activeRole, 'mark_claims_paid');

  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'Unknown';
  const projectName = (id?: string | null) => projects.find((p) => p.id === id)?.name ?? '—';

  const { pending, reviewed, stats } = useMemo(() => {
    const pending = claims
      .filter((c) => c.status === 'submitted')
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const reviewed = claims
      .filter((c) => c.status !== 'submitted')
      .sort((a, b) => (b.reviewed_at ?? b.created_at).localeCompare(a.reviewed_at ?? a.created_at));
    const pendingValue = round2(pending.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0));
    const approvedUnpaid = claims.filter((c) => c.status === 'approved');
    const approvedUnpaidValue = round2(
      approvedUnpaid.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0),
    );
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const approvedThisMonth = claims.filter(
      (c) => c.status === 'approved' && (c.reviewed_at ?? '').startsWith(monthPrefix),
    );
    return {
      pending,
      reviewed,
      stats: {
        pendingValue,
        approvedUnpaidCount: approvedUnpaid.length,
        approvedUnpaidValue,
        approvedThisMonth: approvedThisMonth.length,
      },
    };
  }, [claims]);

  if (!can(activeRole, 'review_claims')) {
    return (
      <Screen>
        <TopBar />
        <NoAccess role={activeRole} resource="the approval queue" />
      </Screen>
    );
  }

  const baseData = tab === 'pending' ? pending : tab === 'reviewed' ? reviewed : claims;
  const q = search.trim().toLowerCase();
  const data = q
    ? baseData.filter((c) =>
        `${c.title} ${c.merchant_name ?? ''} ${profileName(c.submitted_by)} ${projectName(c.project_id)}`
          .toLowerCase()
          .includes(q),
      )
    : baseData;

  const runApprove = async () => {
    if (!confirm || !activeEntityId || !auth || busy) return;
    setBusy(true);
    try {
      await api.approveClaim(activeEntityId, confirm.claim.id, auth.profile.id);
      toast.success('Claim approved & posted', 'A balanced journal entry was created automatically.');
      invalidate();
      setConfirm(null);
    } catch (err) {
      toast.error('Unable to approve claim', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const runPay = async () => {
    if (!confirm || !activeEntityId || busy) return;
    setBusy(true);
    try {
      await api.markClaimPaid(activeEntityId, confirm.claim.id);
      toast.success('Claim marked as paid', 'Staff reimbursement settled.');
      invalidate();
      setConfirm(null);
    } catch (err) {
      toast.error('Unable to mark claim paid', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const loading = claimsQuery.isLoading;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar />
      <PageHeading
        overline="Finance"
        title="Approval Command Center"
        description="Review field expense claims with receipt evidence. Approving posts a balanced double-entry journal automatically."
      />

      <View style={styles.grid}>
        <StatCard
          label="Awaiting your review"
          value={String(pending.length)}
          icon="inbox"
          tone="amber"
          loading={loading}
          hint={`${formatMoney(stats.pendingValue, currency)} total value`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Approved this month"
          value={String(stats.approvedThisMonth)}
          icon="check-circle"
          tone="teal"
          loading={loading}
          hint="Auto-posted to the General Ledger"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Approved — awaiting payout"
          value={formatMoney(stats.approvedUnpaidValue, currency)}
          icon="credit-card"
          tone="sky"
          loading={loading}
          hint={`${stats.approvedUnpaidCount} claim${stats.approvedUnpaidCount === 1 ? '' : 's'} ready to reimburse`}
          style={{ flexBasis: '100%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<TabKey>
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Pending', value: 'pending', count: pending.length },
            { label: 'Reviewed', value: 'reviewed', count: reviewed.length },
            { label: 'All claims', value: 'all', count: claims.length },
          ]}
        />
      </View>

      <View style={{ marginBottom: spacing.md }}>
        <View style={styles.searchWrap}>
          <Feather name="search" size={15} color={colors.muted} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search title, merchant or staff…"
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

      {claimsQuery.isError ? (
        <ErrorState
          message={claimsQuery.error instanceof Error ? claimsQuery.error.message : undefined}
          onRetry={() => void claimsQuery.refetch()}
        />
      ) : loading ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={140} radius={20} />
          ))}
        </View>
      ) : data.length === 0 ? (
        <EmptyState
          icon={tab === 'pending' ? 'check-circle' : 'inbox'}
          tone={tab === 'pending' ? 'emerald' : 'teal'}
          title={tab === 'pending' ? 'Inbox zero — nothing to approve' : 'No claims found'}
          description={
            tab === 'pending'
              ? 'New field expense claims will appear here in real time as mobile submissions arrive.'
              : 'Try a different tab or clear your search.'
          }
        />
      ) : (
        <View style={{ gap: 10 }}>
          {data.map((claim) => {
            const name = profileName(claim.submitted_by);
            const canRowPay = canPay && claim.status === 'approved';
            return (
              <Pressable
                key={claim.id}
                onPress={() => navigation.navigate('ClaimDetail', { claimId: claim.id })}
                style={({ pressed }) => [styles.card, pressed && { borderColor: '#99f6e4', backgroundColor: '#fbfefe' }]}
              >
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
                      {claim.title}
                    </Text>
                    <Text numberOfLines={1} style={[text.small, { marginTop: 2 }]}>
                      {claim.merchant_name || 'No merchant'} · {formatDate(claim.expense_date)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
                      {formatMoney(claim.gross_amount, claim.currency)}
                    </Text>
                    {claim.currency !== currency ? (
                      <Text style={[text.small, { fontSize: 10.5 }]}>
                        ≈ {formatMoney(round2(claim.gross_amount * claim.exchange_rate), currency)}
                      </Text>
                    ) : (
                      <Text style={[text.small, { fontSize: 10.5 }]}>VAT {formatMoney(claim.vat_amount, claim.currency, { compact: true })}</Text>
                    )}
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                    <Avatar name={name} size={24} />
                    <View style={{ flexShrink: 1 }}>
                      <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '600', color: colors.inkSoft }}>
                        {name}
                      </Text>
                      <Text numberOfLines={1} style={[text.small, { fontSize: 10 }]}>
                        {projectName(claim.project_id)} · {relativeTime(claim.created_at)}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {claim.receipt_path ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Feather name="paperclip" size={11} color={colors.primary} />
                        <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.primary }}>Receipt</Text>
                      </View>
                    ) : null}
                    <ClaimStatusBadge status={claim.status} size="sm" />
                  </View>
                </View>

                {claim.status === 'submitted' ? (
                  <View style={styles.actions}>
                    <Button
                      title="Reject"
                      icon="x-circle"
                      variant="outline"
                      size="sm"
                      onPress={() => setRejectClaim(claim)}
                      textStyle={{ color: colors.danger }}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="Approve"
                      icon="check"
                      variant="success"
                      size="sm"
                      onPress={() => setConfirm({ claim, action: 'approve' })}
                      style={{ flex: 1.2 }}
                    />
                  </View>
                ) : canRowPay ? (
                  <View style={styles.actions}>
                    <Button
                      title="Mark paid"
                      icon="credit-card"
                      variant="outline"
                      size="sm"
                      onPress={() => setConfirm({ claim, action: 'pay' })}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="View details"
                      icon="eye"
                      variant="soft"
                      size="sm"
                      onPress={() => navigation.navigate('ClaimDetail', { claimId: claim.id })}
                      style={{ flex: 1 }}
                    />
                  </View>
                ) : claim.status === 'rejected' && claim.rejection_reason ? (
                  <View style={styles.rejectNote}>
                    <Text style={{ fontSize: 11.5, lineHeight: 16, color: colors.dangerText }}>
                      <Text style={{ fontWeight: '700' }}>Rejected: </Text>
                      {claim.rejection_reason}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}

      <Text style={[text.small, { marginTop: spacing.lg, paddingHorizontal: 2 }]}>
        Tap any claim to inspect the receipt, accounting preview and full details. Approvals and rejections are recorded in
        the immutable audit log.
      </Text>

      <ConfirmSheet
        visible={confirm?.action === 'approve'}
        title="Approve & post this claim?"
        description={
          confirm
            ? `${confirm.claim.title} · ${formatMoney(confirm.claim.gross_amount, confirm.claim.currency)}. A balanced journal (Dr Expense + Dr Input VAT / Cr Staff Payable) will be posted automatically.`
            : undefined
        }
        confirmLabel="Approve & post"
        icon="check-circle"
        tone="emerald"
        loading={busy}
        onConfirm={() => void runApprove()}
        onClose={() => setConfirm(null)}
      />
      <ConfirmSheet
        visible={confirm?.action === 'pay'}
        title="Mark reimbursement as paid?"
        description={
          confirm
            ? `${confirm.claim.title} · ${formatMoney(confirm.claim.gross_amount, confirm.claim.currency)}. This settles the staff payable for this claim.`
            : undefined
        }
        confirmLabel="Mark as paid"
        icon="credit-card"
        tone="emerald"
        loading={busy}
        onConfirm={() => void runPay()}
        onClose={() => setConfirm(null)}
      />
      <RejectClaimModal claim={rejectClaim} visible={Boolean(rejectClaim)} onClose={() => setRejectClaim(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  actions: { flexDirection: 'row', gap: 8, marginTop: 11 },
  rejectNote: {
    marginTop: 9,
    padding: 9,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
});
