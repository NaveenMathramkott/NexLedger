import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  buildClaimJournalLines,
  can,
  formatMoney,
  formatRate,
  round2,
  type ClaimStatus,
} from '@nexledger/shared';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { RejectClaimModal } from '../components/RejectClaimModal';
import {
  AppBar,
  Avatar,
  Button,
  Card,
  ClaimStatusBadge,
  EmptyState,
  ErrorState,
  InfoRow,
  Screen,
  SectionTitle,
  Skeleton,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDate, formatDateTime, relativeTime } from '../lib/format';
import { useAccounts, useClaims, useInvalidateAll, useJournals, useProfiles, useProjects } from '../lib/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing, tones } from '../theme';

function statusCopy(status: ClaimStatus): string {
  switch (status) {
    case 'submitted':
      return 'Awaiting manager review. Approving posts to the ledger automatically.';
    case 'approved':
      return 'Approved and posted to the General Ledger. Awaiting reimbursement payout.';
    case 'paid':
      return 'Reimbursement paid to the staff member.';
    case 'rejected':
      return 'Rejected — no journal entry was created.';
    default:
      return 'Draft claim.';
  }
}

function Metric({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={[styles.metric, highlight && { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
      <Text style={[text.small, { fontSize: 9.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, color: highlight ? colors.primary : colors.muted }]}>
        {label}
      </Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 3, fontSize: 13.5, fontWeight: '700', color: highlight ? colors.primaryDark : colors.ink }}>
        {value}
      </Text>
    </View>
  );
}

export function ClaimDetailScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ClaimDetail'>>();
  const claimId = route.params.claimId;
  const { activeRole, activeEntity, activeEntityId, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();

  const claimsQuery = useClaims();
  const accountsQuery = useAccounts();
  const profilesQuery = useProfiles();
  const projectsQuery = useProjects();
  const journalsQuery = useJournals(can(activeRole, 'view_ledger'));
  const [rejectOpen, setRejectOpen] = useState(false);
  const [confirm, setConfirm] = useState<'approve' | 'pay' | null>(null);
  const [busy, setBusy] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const claim = (claimsQuery.data ?? []).find((c) => c.id === claimId) ?? null;
  const accounts = accountsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const journals = journalsQuery.data;
  const baseCurrency = activeEntity?.base_currency ?? 'AED';

  const receiptPath = claim?.receipt_path ?? null;
  const receiptQuery = useQuery({
    queryKey: ['receipt-url', receiptPath],
    queryFn: () => api.getReceiptUrl(receiptPath as string),
    enabled: Boolean(receiptPath),
    staleTime: 5 * 60_000,
  });

  const previewLines = useMemo(() => (claim ? buildClaimJournalLines(claim, accounts) : []), [accounts, claim]);

  if (claimsQuery.isLoading && !claim) {
    return (
      <Screen>
        <AppBar title="Expense claim" subtitle="Loading" onBack={() => navigation.goBack()} />
        <Skeleton height={160} radius={20} />
        <Skeleton height={90} radius={20} style={{ marginTop: 12 }} />
        <Skeleton height={220} radius={20} style={{ marginTop: 12 }} />
      </Screen>
    );
  }

  if (!claim) {
    return (
      <Screen>
        <AppBar title="Expense claim" subtitle="Not found" onBack={() => navigation.goBack()} />
        {claimsQuery.isError ? (
          <ErrorState message={claimsQuery.error instanceof Error ? claimsQuery.error.message : undefined} onRetry={() => void claimsQuery.refetch()} />
        ) : (
          <EmptyState icon="file-text" title="Claim not found" description="This claim may have been removed or you no longer have access to it." />
        )}
      </Screen>
    );
  }

  const submitter = profiles.find((p) => p.id === claim.submitted_by);
  const reviewer = claim.reviewed_by ? profiles.find((p) => p.id === claim.reviewed_by) : null;
  const project = projects.find((p) => p.id === claim.project_id);
  const expenseAccount = accounts.find((a) => a.id === claim.expense_account_id);
  const entry = journals?.entries.find((e) => e.id === claim.journal_entry_id);
  const entryLines = entry ? (journals?.lines ?? []).filter((l) => l.journal_entry_id === entry.id) : [];
  const rate = claim.exchange_rate || 1;
  const accountLabel = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    return a ? `${a.code} · ${a.name}` : 'Account';
  };
  const receiptUrl = receiptQuery.data ?? null;
  const isImage =
    Boolean(receiptUrl) &&
    !imgFailed &&
    !receiptPath?.toLowerCase().endsWith('.pdf') &&
    (receiptUrl!.startsWith('data:image') || receiptUrl!.startsWith('http'));

  const canReview = can(activeRole, 'review_claims') && claim.status === 'submitted';
  const canPay = can(activeRole, 'mark_claims_paid') && claim.status === 'approved';

  const doApprove = async () => {
    if (!activeEntityId || !auth || busy) return;
    setBusy(true);
    try {
      await api.approveClaim(activeEntityId, claim.id, auth.profile.id);
      toast.success('Claim approved & posted', 'The ledger entry was created automatically.');
      invalidate();
      setConfirm(null);
    } catch (err) {
      toast.error('Unable to approve claim', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const doPay = async () => {
    if (!activeEntityId || busy) return;
    setBusy(true);
    try {
      await api.markClaimPaid(activeEntityId, claim.id);
      toast.success('Claim marked as paid', 'The staff reimbursement has been settled.');
      invalidate();
      setConfirm(null);
    } catch (err) {
      toast.error('Unable to mark claim paid', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <AppBar
        title="Expense claim"
        subtitle={entry?.entry_number || `Submitted ${relativeTime(claim.created_at)}`}
        onBack={() => navigation.goBack()}
      />

      {/* Hero summary */}
      <View style={[styles.hero, { backgroundColor: colors.navy }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <ClaimStatusBadge status={claim.status} />
          <Text style={{ fontSize: 11.5, color: '#94a3b8' }}>Submitted {formatDate(claim.created_at)}</Text>
        </View>
        <Text style={styles.heroTitle}>{claim.title}</Text>
        <Text style={styles.heroSub}>{statusCopy(claim.status)}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: spacing.md }}>
          <Text style={styles.heroAmount}>{formatMoney(claim.gross_amount, claim.currency)}</Text>
          {claim.currency !== baseCurrency ? (
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#99f6e4' }}>
              ≈ {formatMoney(round2(claim.gross_amount * rate), baseCurrency)}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Amounts */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.md }}>
        <Metric label="Gross" value={formatMoney(claim.gross_amount, claim.currency)} />
        <Metric label="VAT" value={formatMoney(claim.vat_amount, claim.currency)} />
        <Metric label="Net expense" value={formatMoney(round2(claim.gross_amount - claim.vat_amount), claim.currency)} />
        <Metric label={`Base ${baseCurrency}`} value={formatMoney(round2(claim.gross_amount * rate), baseCurrency)} highlight />
      </View>

      {/* Details */}
      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle title="Claim details" icon="file-text" />
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <InfoRow icon="user" label="Submitted by" value={submitter?.full_name ?? 'Unknown'} tone="teal" />
            <InfoRow icon="calendar" label="Expense date" value={formatDate(claim.expense_date)} tone="teal" />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <InfoRow icon="shopping-bag" label="Merchant" value={claim.merchant_name || '—'} tone="slate" />
            <InfoRow icon="briefcase" label="Project / campaign" value={project?.name ?? 'Unassigned'} tone="slate" />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <InfoRow
              icon="layers"
              label="Expense account"
              value={expenseAccount ? `${expenseAccount.code} · ${expenseAccount.name}` : '—'}
              tone="indigo"
            />
            <InfoRow
              icon="dollar-sign"
              label="Transaction currency"
              value={claim.currency !== baseCurrency ? `${claim.currency} · 1 = ${formatRate(rate)} ${baseCurrency}` : `${claim.currency} · base`}
              tone="sky"
            />
          </View>
        </View>
      </Card>

      {/* Rejected / approved banners */}
      {claim.status === 'rejected' ? (
        <View style={[styles.banner, { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }]}>
          <Feather name="x-circle" size={17} color={colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.dangerText }}>
              Rejected{reviewer ? ` by ${reviewer.full_name}` : ''}
              {claim.reviewed_at ? ` · ${formatDate(claim.reviewed_at)}` : ''}
            </Text>
            <Text style={{ marginTop: 3, fontSize: 12, lineHeight: 17, color: colors.dangerText }}>
              {claim.rejection_reason || 'No reason provided.'}
            </Text>
          </View>
        </View>
      ) : null}

      {(claim.status === 'approved' || claim.status === 'paid') && reviewer ? (
        <View style={[styles.banner, { backgroundColor: colors.successSoft, borderColor: colors.successBorder }]}>
          <Feather name="check-circle" size={17} color={colors.success} />
          <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.successText }}>
            {claim.status === 'paid' ? 'Settled' : 'Approved'} by {reviewer.full_name}
            {claim.reviewed_at ? ` on ${formatDate(claim.reviewed_at)}` : ''}
          </Text>
        </View>
      ) : null}

      {/* Receipt */}
      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle title="Receipt" icon="paperclip" />
        {!receiptPath ? (
          <View style={styles.dashedBox}>
            <Feather name="image" size={15} color={colors.muted} />
            <Text style={text.small}>No receipt was attached to this claim.</Text>
          </View>
        ) : receiptQuery.isLoading ? (
          <Skeleton height={170} radius={14} />
        ) : isImage ? (
          <View style={{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceMuted }}>
            <Image
              source={{ uri: receiptUrl as string }}
              style={{ width: '100%', height: 230 }}
              resizeMode="contain"
              onError={() => setImgFailed(true)}
            />
          </View>
        ) : (
          <View style={styles.dashedBox}>
            <Feather name="file-text" size={15} color={colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={[text.small, { fontFamily: 'monospace' }]} numberOfLines={1}>
                {receiptPath}
              </Text>
              <Text style={[text.small, { marginTop: 4 }]}>
                {receiptUrl
                  ? 'Receipt preview unavailable — open the signed URL from a browser if needed.'
                  : 'Stored privately in the receipts bucket. A signed URL is generated on demand.'}
              </Text>
            </View>
          </View>
        )}
      </Card>

      {/* Ledger effect */}
      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle title="Ledger effect" icon="book-open" />
        {entry ? (
          <View style={styles.ledgerBox}>
            <View style={styles.ledgerHead}>
              <View style={{ flex: 1 }}>
                <Text style={[text.mono, { fontWeight: '700', color: colors.ink }]}>{entry.entry_number}</Text>
                <Text style={[text.small, { fontSize: 11 }]} numberOfLines={1}>
                  {entry.description}
                </Text>
              </View>
              <Text style={[text.small, { fontSize: 11 }]}>{formatDate(entry.entry_date)}</Text>
            </View>
            {entryLines.map((l) => (
              <View key={l.id} style={styles.ledgerRow}>
                <Text style={{ flex: 1, fontSize: 12, color: colors.ink }} numberOfLines={2}>
                  {accountLabel(l.account_id)}
                </Text>
                <Text style={styles.ledgerAmount}>
                  {l.debit_base > 0 ? `Dr ${formatMoney(l.debit_base, baseCurrency)}` : ''}
                </Text>
                <Text style={styles.ledgerAmount}>
                  {l.credit_base > 0 ? `Cr ${formatMoney(l.credit_base, baseCurrency)}` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : claim.status === 'submitted' ? (
          <View style={styles.ledgerBox}>
            <View style={[styles.ledgerHead, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.muted }}>
                Preview — will post automatically on approval
              </Text>
            </View>
            {previewLines.map((l, i) => (
              <View key={i} style={styles.ledgerRow}>
                <Text style={{ flex: 1, fontSize: 12, color: colors.ink }} numberOfLines={2}>
                  {accountLabel(l.account_id)}
                </Text>
                <Text style={styles.ledgerAmount}>
                  {l.debit_amount > 0 ? `Dr ${formatMoney(round2(l.debit_amount * rate), baseCurrency)}` : ''}
                </Text>
                <Text style={styles.ledgerAmount}>
                  {l.credit_amount > 0 ? `Cr ${formatMoney(round2(l.credit_amount * rate), baseCurrency)}` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.dashedBox}>
            <Feather name="book-open" size={15} color={colors.muted} />
            <Text style={text.small}>No journal entry is linked to this claim.</Text>
          </View>
        )}
      </Card>

      <Text style={[text.small, { marginTop: spacing.md, paddingHorizontal: 2 }]}>
        Claim ID <Text style={{ fontFamily: 'monospace' }}>{claim.id.slice(0, 8)}…</Text> · Created {formatDateTime(claim.created_at)}
      </Text>

      {/* Actions */}
      {canReview || canPay ? (
        <View style={{ gap: 10, marginTop: spacing.lg }}>
          {canPay ? (
            <Button
              title="Mark as paid"
              icon="check-circle"
              variant="success"
              size="lg"
              fullWidth
              onPress={() => setConfirm('pay')}
            />
          ) : null}
          {canReview ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Reject" icon="x-circle" variant="outline" onPress={() => setRejectOpen(true)} style={{ flex: 1 }} textStyle={{ color: colors.danger }} />
              <Button title="Approve & post" icon="check" variant="success" onPress={() => setConfirm('approve')} style={{ flex: 1.4 }} />
            </View>
          ) : null}
        </View>
      ) : null}

      <ConfirmSheet
        visible={confirm === 'approve'}
        title="Approve this claim?"
        description={`${claim.title} · ${formatMoney(claim.gross_amount, claim.currency)}. Approving auto-posts a balanced journal to the General Ledger.`}
        confirmLabel="Approve & post"
        icon="check-circle"
        tone="emerald"
        loading={busy}
        onConfirm={() => void doApprove()}
        onClose={() => setConfirm(null)}
      />
      <ConfirmSheet
        visible={confirm === 'pay'}
        title="Mark reimbursement as paid?"
        description={`${claim.title} · ${formatMoney(round2(claim.gross_amount * rate), baseCurrency)}. This settles the staff payable for this claim.`}
        confirmLabel="Mark as paid"
        icon="check-circle"
        tone="emerald"
        loading={busy}
        onConfirm={() => void doPay()}
        onClose={() => setConfirm(null)}
      />
      <RejectClaimModal claim={claim} visible={rejectOpen} onClose={() => setRejectOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xxl,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  heroTitle: { marginTop: spacing.sm, fontSize: 21, fontWeight: '700', color: '#ffffff', letterSpacing: -0.4, lineHeight: 27 },
  heroSub: { marginTop: 4, fontSize: 12.5, lineHeight: 18, color: '#b6c6d1' },
  heroAmount: { fontSize: 26, fontWeight: '700', color: '#ffffff', letterSpacing: -0.6 },
  metric: {
    flex: 1,
    minWidth: 0,
    padding: 9,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: spacing.md,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  dashedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  ledgerBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  ledgerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  ledgerAmount: { width: 92, textAlign: 'right', fontSize: 11.5, color: colors.muted, fontWeight: '500' },
});
