import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import {
  can,
  formatMoney,
  monthLabel,
  monthStart,
  round2,
  type ExpenseClaim,
  type WorkforceShift,
} from '@nexledger/shared';
import { ExpenseDonut, RevenueExpenseChart } from '../components/charts';
import { TopBar } from '../components/TopBar';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ClaimStatusBadge,
  EmptyState,
  Screen,
  SectionTitle,
  ShiftStatusBadge,
  Skeleton,
  StatCard,
  text,
  type IconName,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { firstName, formatDate, formatDateTime, formatTime, greeting, relativeTime } from '../lib/format';
import { captureLocation } from '../lib/location';
import {
  useAuditLogs,
  useClaims,
  useInvalidateAll,
  useJournals,
  useProfitAndLoss,
  useProjects,
  useProfiles,
  useShifts,
  useTrialBalance,
  useVatSummary,
} from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones } from '../theme';

function shadowCard() {
  return {
    shadowColor: '#0f1b2d',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  };
}

export function DashboardScreen() {
  const { activeRole } = useApp();
  if (activeRole === 'field_staff') return <StaffDashboard />;
  return <ManagerDashboard />;
}

/* ================================ Manager ================================ */

function ManagerDashboard() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeEntity, activeRole, auth, activeEntityId } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const currency = activeEntity?.base_currency ?? 'AED';
  const canReview = can(activeRole, 'review_claims');
  const canViewLedger = can(activeRole, 'view_ledger');
  const canViewAudit = can(activeRole, 'view_audit');

  const tbQuery = useTrialBalance();
  const pnlQuery = useProfitAndLoss();
  const vatQuery = useVatSummary();
  const claimsQuery = useClaims();
  const journalsQuery = useJournals(canViewLedger);
  const projectsQuery = useProjects();
  const profilesQuery = useProfiles();
  const auditQuery = useAuditLogs(canViewAudit);

  const tb = tbQuery.data ?? [];
  const pnl = pnlQuery.data ?? [];
  const vat = vatQuery.data ?? [];
  const claims = claimsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const audit = auditQuery.data ?? [];
  const entries = journalsQuery.data?.entries ?? [];
  const lines = journalsQuery.data?.lines ?? [];

  const loading = tbQuery.isLoading || pnlQuery.isLoading || vatQuery.isLoading || claimsQuery.isLoading;
  const currentMonth = monthStart(new Date().toISOString());

  const metrics = useMemo(() => {
    const revenue = round2(pnl.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0));
    const expenses = round2(pnl.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0));
    const netProfit = round2(revenue - expenses);
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    const monthRevenue = pnl
      .filter((r) => r.category === 'revenue' && r.period_month === currentMonth)
      .reduce((s, r) => s + r.amount_base, 0);

    const balance = (codes: string[]) => tb.filter((r) => codes.includes(r.code)).reduce((s, r) => s + r.net_balance, 0);
    const bank = balance(['1010']);
    const receivables = balance(['1020']);
    const payables = -balance(['2020', '2010']);

    const outputVat = vat.reduce((s, r) => s + r.output_vat_payable, 0);
    const inputVat = vat.reduce((s, r) => s + r.input_vat_recoverable, 0);
    const netVat = round2(outputVat - inputVat);
    const currentVat = vat.find((r) => r.vat_period === currentMonth);

    const pending = claims.filter((c) => c.status === 'submitted');
    const approvedUnpaid = claims.filter((c) => c.status === 'approved');
    const sumBase = (list: ExpenseClaim[]) => round2(list.reduce((s, c) => s + c.gross_amount * c.exchange_rate, 0));

    return {
      revenue,
      expenses,
      netProfit,
      margin,
      monthRevenue,
      bank,
      receivables,
      payables,
      netVat,
      currentVat,
      pending,
      pendingTotal: sumBase(pending),
      approvedUnpaid,
      unpaidTotal: sumBase(approvedUnpaid),
    };
  }, [claims, currentMonth, pnl, tb, vat]);

  const activeProjects = projects.filter((p) => p.is_active);
  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'System';
  const recentEntries = entries.slice(0, 4);
  const entryTotal = (entryId: string) =>
    round2(lines.filter((l) => l.journal_entry_id === entryId).reduce((s, l) => s + l.debit_base, 0));

  const goTab = (screen: string) => navigation.navigate('Tabs', { screen });

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <TopBar />

      {/* Greeting hero */}
      <LinearGradient
        colors={['#071a22', '#0b2a33', '#0d3f3c']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View pointerEvents="none" style={[styles.heroOrb, { top: -50, right: -40, backgroundColor: 'rgba(45,212,191,0.14)' }]} />
        <View pointerEvents="none" style={[styles.heroOrb, { bottom: -70, left: -30, backgroundColor: 'rgba(16,185,129,0.10)' }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <View style={styles.heroPill}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#34d399' }} />
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#a7f3d0', letterSpacing: 0.5 }}>LIVE · REALTIME</Text>
          </View>
          {activeRole ? <Badge label={activeRole === 'owner' ? 'Owner' : activeRole === 'finance_admin' ? 'Finance Admin' : 'Project Manager'} tone="teal" size="sm" /> : null}
        </View>
        <Text style={styles.heroGreeting}>
          {greeting()}, {firstName(auth?.profile.full_name)}
        </Text>
        <Text style={styles.heroSub} numberOfLines={2}>
          {activeEntity?.name} · {currency} consolidated books
          {activeEntity?.trn_number ? ` · TRN ${activeEntity.trn_number}` : ' · TRN not set'}
        </Text>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.lg, flexWrap: 'wrap' }}>
          {can(activeRole, 'manage_ledger') ? (
            <Pressable
              onPress={() => navigation.navigate('NewJournal')}
              style={({ pressed }) => [styles.heroAction, pressed && { opacity: 0.8 }]}
            >
              <Feather name="file-plus" size={14} color="#0a1c26" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0a1c26' }}>New journal</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => navigation.navigate('ClaimForm')}
            style={({ pressed }) => [styles.heroActionGhost, pressed && { opacity: 0.8 }]}
          >
            <Feather name="file-text" size={14} color="#ccfbf1" />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ccfbf1' }}>Expense claim</Text>
          </Pressable>
          {canReview ? (
            <Pressable
              onPress={() => goTab('Approvals')}
              style={({ pressed }) => [styles.heroActionGhost, pressed && { opacity: 0.8 }]}
            >
              <Feather name="inbox" size={14} color="#ccfbf1" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ccfbf1' }}>Approvals</Text>
              {metrics.pending.length > 0 ? (
                <View style={styles.heroCount}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#78350f' }}>{metrics.pending.length}</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </View>
      </LinearGradient>

      {/* Primary KPIs */}
      <SectionTitle title="Financial overview" subtitle="All posted periods · base currency" style={{ marginTop: spacing.xl }} icon="bar-chart-2" />
      <View style={styles.grid}>
        <StatCard
          label="Total revenue"
          value={formatMoney(metrics.revenue, currency)}
          icon="trending-up"
          tone="teal"
          loading={loading}
          hint={`${formatMoney(metrics.monthRevenue, currency, { compact: true })} posted this month`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Net profit"
          value={formatMoney(metrics.netProfit, currency)}
          icon="percent"
          tone="indigo"
          loading={loading}
          hint={`${metrics.margin.toFixed(1)}% margin · expenses ${formatMoney(metrics.expenses, currency, { compact: true })}`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Cash & bank"
          value={formatMoney(metrics.bank, currency)}
          icon="credit-card"
          tone="sky"
          loading={loading}
          hint={`Receivables ${formatMoney(metrics.receivables, currency, { compact: true })} · Payables ${formatMoney(metrics.payables, currency, { compact: true })}`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="VAT position"
          value={formatMoney(metrics.netVat, currency)}
          icon="shield"
          tone={metrics.netVat >= 0 ? 'amber' : 'teal'}
          loading={loading}
          hint={
            metrics.currentVat
              ? `This month: ${metrics.currentVat.net_vat_due >= 0 ? 'payable' : 'refundable'} ${formatMoney(Math.abs(metrics.currentVat.net_vat_due), currency, { compact: true })}`
              : 'No VAT activity this month yet'
          }
          style={{ flexBasis: '47%' }}
        />
      </View>

      {/* Operational KPIs */}
      <SectionTitle title="Operations" subtitle="Approvals, payouts and field activity" style={{ marginTop: spacing.xl }} icon="activity" />
      <View style={styles.grid}>
        <StatCard
          label="Pending approvals"
          value={String(metrics.pending.length)}
          icon="inbox"
          tone="amber"
          loading={claimsQuery.isLoading}
          hint={`${formatMoney(metrics.pendingTotal, currency)} awaiting review`}
          style={{ flexBasis: '47%' }}
          onPress={canReview ? () => goTab('Approvals') : undefined}
        />
        <StatCard
          label="Staff payable"
          value={formatMoney(metrics.unpaidTotal, currency)}
          icon="credit-card"
          tone="rose"
          loading={claimsQuery.isLoading}
          hint={`${metrics.approvedUnpaid.length} approved claim${metrics.approvedUnpaid.length === 1 ? '' : 's'} awaiting payout`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Accounts receivable"
          value={formatMoney(metrics.receivables, currency)}
          icon="book-open"
          tone="teal"
          loading={loading}
          hint="Client invoices not yet settled"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Active projects"
          value={String(activeProjects.length)}
          icon="briefcase"
          tone="slate"
          loading={projectsQuery.isLoading}
          hint={`${formatMoney(activeProjects.reduce((s, p) => s + p.budget_amount, 0), currency, { compact: true })} total budget`}
          style={{ flexBasis: '47%' }}
          onPress={() => navigation.navigate('Tabs', { screen: 'More' })}
        />
      </View>

      {/* Charts */}
      <Card style={{ marginTop: spacing.xl }}>
        <SectionTitle title="Revenue vs expenses" subtitle={`Posted journal activity in ${currency}, by month`} />
        {pnlQuery.isLoading ? (
          <Skeleton height={200} radius={14} />
        ) : (
          <RevenueExpenseChart rows={pnl} currency={currency} />
        )}
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle title="Expense breakdown" subtitle="By account · all posted entries" />
        {pnlQuery.isLoading ? (
          <Skeleton height={140} radius={14} />
        ) : (
          <ExpenseDonut rows={pnl} currency={currency} />
        )}
      </Card>

      {/* Approval queue */}
      {canReview ? (
        <Card style={{ marginTop: spacing.md }}>
          <SectionTitle
            title="Approval queue"
            subtitle="Submitted claims waiting for review"
            icon="inbox"
            right={
              <Pressable onPress={() => goTab('Approvals')} hitSlop={8}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>View all</Text>
              </Pressable>
            }
          />
          {claimsQuery.isLoading ? (
            <View style={{ gap: 8 }}>
              <Skeleton height={58} radius={14} />
              <Skeleton height={58} radius={14} />
            </View>
          ) : metrics.pending.length === 0 ? (
            <View style={styles.caughtUp}>
              <View style={[styles.caughtUpIcon, { backgroundColor: tones.emerald.bg }]}>
                <Feather name="check-circle" size={18} color={tones.emerald.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>All caught up</Text>
                <Text style={text.small}>No claims are waiting for approval right now.</Text>
              </View>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {metrics.pending.slice(0, 4).map((claim) => (
                <Pressable
                  key={claim.id}
                  onPress={() => navigation.navigate('ClaimDetail', { claimId: claim.id })}
                  style={({ pressed }) => [styles.queueRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                >
                  <Avatar name={profileName(claim.submitted_by)} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                      {claim.title}
                    </Text>
                    <Text numberOfLines={1} style={text.small}>
                      {profileName(claim.submitted_by)} · {relativeTime(claim.created_at)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }}>
                      {formatMoney(claim.gross_amount, claim.currency)}
                    </Text>
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.primary }}>Review →</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      ) : null}

      {/* Recent journals */}
      {canViewLedger ? (
        <Card style={{ marginTop: spacing.md }}>
          <SectionTitle
            title="Recent journal entries"
            subtitle="Latest postings to the general ledger"
            icon="book-open"
            right={
              <Pressable onPress={() => goTab('Ledger')} hitSlop={8}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>Open ledger</Text>
              </Pressable>
            }
          />
          {journalsQuery.isLoading ? (
            <View style={{ gap: 8 }}>
              <Skeleton height={46} radius={12} />
              <Skeleton height={46} radius={12} />
            </View>
          ) : recentEntries.length === 0 ? (
            <Text style={[text.small, { textAlign: 'center', paddingVertical: 16 }]}>No journal entries yet.</Text>
          ) : (
            <View style={{ gap: 2 }}>
              {recentEntries.map((e) => (
                <Pressable
                  key={e.id}
                  onPress={() => goTab('Ledger')}
                  style={({ pressed }) => [styles.journalRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                >
                  <View style={styles.journalIcon}>
                    <Feather name="book-open" size={14} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: colors.ink }}>
                      {e.description}
                    </Text>
                    <Text numberOfLines={1} style={[text.small, { fontSize: 10.5 }]}>
                      {e.entry_number} · {formatDate(e.entry_date)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }}>
                    {formatMoney(entryTotal(e.id), e.currency)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </Card>
      ) : null}

      {/* Audit activity */}
      {canViewAudit ? (
        <Card style={{ marginTop: spacing.md }}>
          <SectionTitle
            title="Audit activity"
            subtitle="Immutable trail of financial mutations"
            icon="shield"
            right={
              <Pressable onPress={() => navigation.navigate('Tabs', { screen: 'More' })} hitSlop={8}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>More</Text>
              </Pressable>
            }
          />
          {auditQuery.isLoading ? (
            <Skeleton height={90} radius={14} />
          ) : audit.length === 0 ? (
            <Text style={[text.small, { textAlign: 'center', paddingVertical: 10 }]}>No audit events recorded yet.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {audit.slice(0, 4).map((log) => (
                <View key={log.id} style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={styles.timelineDotCol}>
                    <View style={styles.timelineDot} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12.5, lineHeight: 18, color: colors.inkSoft }}>
                      <Text style={{ fontWeight: '700', color: colors.ink }}>{profileName(log.actor_id)}</Text>{' '}
                      {log.action === 'INSERT' ? 'created' : 'updated'}{' '}
                      <Text style={{ fontWeight: '600' }}>
                        {log.table_name === 'expense_claims' ? 'an expense claim' : log.table_name.replace(/_/g, ' ')}
                      </Text>
                    </Text>
                    <Text style={[text.small, { fontSize: 10.5 }]}>
                      {log.record_id.slice(0, 8)}… · {relativeTime(log.created_at)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>
      ) : null}

      <View style={styles.footerMeta}>
        <Badge label="Period" tone="slate" size="sm" />
        <Text style={[text.small, { flex: 1 }]}>
          {monthLabel(currentMonth)} · {entries.length} journal {entries.length === 1 ? 'entry' : 'entries'} · {claims.length} claims ·{' '}
          {projects.length} projects
        </Text>
      </View>
    </Screen>
  );
}

/* ================================= Staff ================================= */

function StaffDashboard() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeEntity, activeRole, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const { refreshing, onRefresh } = useRefresh();
  const currency = activeEntity?.base_currency ?? 'AED';
  const userId = auth?.profile.id;
  const [clockingId, setClockingId] = useState<string | null>(null);

  const claimsQuery = useClaims();
  const shiftsQuery = useShifts();
  const projectsQuery = useProjects();
  const allClaims = claimsQuery.data ?? [];
  const allShifts = shiftsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  const myClaims = useMemo(
    () => allClaims.filter((c) => c.submitted_by === userId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [allClaims, userId],
  );
  const myShifts = useMemo(
    () => allShifts.filter((s) => s.staff_id === userId).sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [allShifts, userId],
  );
  const upcoming = myShifts.filter((s) => s.status === 'scheduled' || s.status === 'checked_in');
  const nextShift = upcoming[0] ?? null;
  const nextProject = nextShift ? projects.find((p) => p.id === nextShift.project_id) : null;

  const submitted = myClaims.filter((c) => c.status === 'submitted');
  const approvedUnpaid = myClaims.filter((c) => c.status === 'approved');
  const paid = myClaims.filter((c) => c.status === 'paid');
  const sumBase = (list: ExpenseClaim[]) => round2(list.reduce((s, c) => s + c.gross_amount * c.exchange_rate, 0));

  const clock = async (shift: WorkforceShift) => {
    if (clockingId) return;
    setClockingId(shift.id);
    try {
      const status = shift.status === 'scheduled' ? 'checked_in' : 'completed';
      const coords = await captureLocation();
      await api.updateShiftStatus(shift.id, status, coords);
      toast.success(
        status === 'checked_in' ? 'Clocked in' : 'Shift completed',
        status === 'checked_in'
          ? coords
            ? 'GPS location captured and your manager notified.'
            : 'Clocked in (GPS unavailable — allow location access for attendance capture).'
          : 'Thanks! Your hours have been recorded.',
      );
      invalidate();
    } catch (err) {
      toast.error('Unable to update shift', err instanceof Error ? err.message : undefined);
    } finally {
      setClockingId(null);
    }
  };

  const projectOf = (id: string) => projects.find((p) => p.id === id);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar />

      <LinearGradient colors={['#071a22', '#0b2a33', '#0d3f3c']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View pointerEvents="none" style={[styles.heroOrb, { top: -50, right: -40, backgroundColor: 'rgba(45,212,191,0.14)' }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <View style={styles.heroPill}>
            <Feather name="map-pin" size={10} color="#a7f3d0" />
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#a7f3d0', letterSpacing: 0.5 }}>FIELD WORKSPACE</Text>
          </View>
          {activeRole ? <Badge label="Field Staff" tone="slate" size="sm" /> : null}
        </View>
        <Text style={styles.heroGreeting}>Welcome back, {firstName(auth?.profile.full_name)}</Text>
        <Text style={styles.heroSub}>Your workspace at {activeEntity?.name ?? 'NexLedger'} — submit expenses, track approvals and manage shifts.</Text>
        <Pressable
          onPress={() => navigation.navigate('ClaimForm')}
          style={({ pressed }) => [styles.heroAction, { marginTop: spacing.lg, alignSelf: 'flex-start' }, pressed && { opacity: 0.8 }]}
        >
          <Feather name="plus" size={15} color="#0a1c26" />
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0a1c26' }}>Submit expense claim</Text>
        </Pressable>
      </LinearGradient>

      <View style={[styles.grid, { marginTop: spacing.lg }]}>
        <StatCard
          label="Awaiting approval"
          value={String(submitted.length)}
          icon="clock"
          tone="amber"
          loading={claimsQuery.isLoading}
          hint={`${formatMoney(sumBase(submitted), currency)} pending review`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Approved — unpaid"
          value={formatMoney(sumBase(approvedUnpaid), currency)}
          icon="credit-card"
          tone="sky"
          loading={claimsQuery.isLoading}
          hint={`${approvedUnpaid.length} claim${approvedUnpaid.length === 1 ? '' : 's'} posted to the ledger`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Reimbursed to date"
          value={formatMoney(sumBase(paid), currency)}
          icon="check-circle"
          tone="teal"
          loading={claimsQuery.isLoading}
          hint={`${paid.length} paid claim${paid.length === 1 ? '' : 's'}`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Upcoming shifts"
          value={String(upcoming.length)}
          icon="calendar"
          tone="indigo"
          loading={shiftsQuery.isLoading}
          hint={nextShift ? `Next: ${formatDateTime(nextShift.start_time)}` : 'No shifts scheduled'}
          style={{ flexBasis: '47%' }}
        />
      </View>

      {/* Next shift hero */}
      <LinearGradient
        colors={['#0a1c26', '#0d2b32', '#0f4c46']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.nextShift, { marginTop: spacing.lg }]}
      >
        <View pointerEvents="none" style={[styles.heroOrb, { top: -60, right: -50, backgroundColor: 'rgba(45,212,191,0.13)' }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Feather name="calendar" size={13} color="#99f6e4" />
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#99f6e4', letterSpacing: 1.1 }}>NEXT SHIFT</Text>
          </View>
          {nextShift ? <ShiftStatusBadge status={nextShift.status} size="sm" /> : null}
        </View>
        {nextShift ? (
          <>
            <Text style={styles.nextShiftTitle}>{nextProject?.name ?? 'Assigned project'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 }}>
              <Feather name="map-pin" size={13} color="#cbd5e1" />
              <Text style={{ fontSize: 13, color: '#cbd5e1', flex: 1 }}>
                {nextProject?.location_name ?? 'Location to be confirmed'}
                {nextProject?.client_name ? ` · ${nextProject.client_name}` : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md, flexWrap: 'wrap' }}>
              <View style={styles.nextShiftTime}>
                <Feather name="clock" size={12} color="#5eead4" />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#ffffff' }}>
                  {formatDateTime(nextShift.start_time)} – {formatTime(nextShift.end_time)}
                </Text>
              </View>
            </View>
            {nextShift.field_notes ? (
              <Text style={styles.nextShiftNotes}>{nextShift.field_notes}</Text>
            ) : null}
            {nextShift.status === 'scheduled' || nextShift.status === 'checked_in' ? (
              <Button
                title={
                  nextShift.status === 'scheduled'
                    ? clockingId === nextShift.id
                      ? 'Capturing GPS…'
                      : 'Clock in with GPS'
                    : clockingId === nextShift.id
                      ? 'Completing shift…'
                      : 'Clock out & complete'
                }
                icon={nextShift.status === 'scheduled' ? 'map-pin' : 'check-circle'}
                variant={nextShift.status === 'scheduled' ? 'success' : 'soft'}
                loading={clockingId === nextShift.id}
                onPress={() => void clock(nextShift)}
                style={{ marginTop: spacing.lg, alignSelf: 'flex-start', backgroundColor: nextShift.status === 'scheduled' ? '#10b981' : '#ccfbf1' }}
                textStyle={nextShift.status === 'scheduled' ? { color: '#042f2e' } : { color: colors.primaryDark }}
              />
            ) : null}
          </>
        ) : (
          <View style={{ marginTop: spacing.lg, paddingBottom: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#ffffff' }}>No upcoming shifts</Text>
            <Text style={{ marginTop: 4, fontSize: 12.5, lineHeight: 18, color: '#94a3b8' }}>
              Your manager will assign your next activation here. Pull down to refresh.
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* My schedule */}
      <Card style={{ marginTop: spacing.lg }}>
        <SectionTitle title="My schedule" subtitle="Assigned shifts with GPS attendance" icon="calendar" />
        {shiftsQuery.isLoading ? (
          <View style={{ gap: 8 }}>
            <Skeleton height={52} radius={14} />
            <Skeleton height={52} radius={14} />
          </View>
        ) : myShifts.length === 0 ? (
          <EmptyState icon="calendar" title="No shifts yet" description="Assigned shifts will appear here." />
        ) : (
          <View style={{ gap: 8 }}>
            {myShifts.slice(0, 4).map((s) => {
              const project = projectOf(s.project_id);
              const d = new Date(s.shift_date);
              return (
                <Pressable
                  key={s.id}
                  onPress={() => navigation.navigate('Tabs', { screen: 'Shifts' })}
                  style={({ pressed }) => [styles.shiftRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                >
                  <View style={styles.dateTile}>
                    <Text style={{ fontSize: 9, fontWeight: '700', color: colors.primary, letterSpacing: 0.5 }}>
                      {d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
                    </Text>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: colors.primaryDark, lineHeight: 20 }}>{d.getDate()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                      {project?.name ?? 'Project'}
                    </Text>
                    <Text numberOfLines={1} style={text.small}>
                      {formatTime(s.start_time)}–{formatTime(s.end_time)}
                      {project?.location_name ? ` · ${project.location_name}` : ''}
                    </Text>
                  </View>
                  <ShiftStatusBadge status={s.status} size="sm" />
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {/* My claims */}
      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle
          title="My expense claims"
          subtitle="Updates live when your manager reviews"
          icon="file-text"
          right={
            <Pressable onPress={() => navigation.navigate('ClaimForm')} hitSlop={8}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>+ New claim</Text>
            </Pressable>
          }
        />
        {claimsQuery.isLoading ? (
          <View style={{ gap: 8 }}>
            <Skeleton height={58} radius={14} />
            <Skeleton height={58} radius={14} />
          </View>
        ) : myClaims.length === 0 ? (
          <EmptyState
            icon="file-text"
            title="No expense claims yet"
            description="Snap a receipt from the field and submit your first reimbursement."
            actionLabel="Submit expense claim"
            onAction={() => navigation.navigate('ClaimForm')}
          />
        ) : (
          <View style={{ gap: 8 }}>
            {myClaims.slice(0, 5).map((claim) => (
              <Pressable
                key={claim.id}
                onPress={() => navigation.navigate('ClaimDetail', { claimId: claim.id })}
                style={({ pressed }) => [styles.claimRow, pressed && { borderColor: '#99f6e4', backgroundColor: colors.surfaceMuted }]}
              >
                <View style={styles.claimIcon}>
                  <Feather name="file-text" size={15} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                    {claim.title}
                  </Text>
                  <Text numberOfLines={1} style={text.small}>
                    {claim.merchant_name || 'No merchant'} · {formatDate(claim.expense_date)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>
                    {formatMoney(claim.gross_amount, claim.currency)}
                  </Text>
                  <ClaimStatusBadge status={claim.status} size="sm" />
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xxl,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  heroOrb: { position: 'absolute', width: 200, height: 200, borderRadius: 100 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(45,212,191,0.12)',
  },
  heroGreeting: { fontSize: 23, fontWeight: '700', color: '#ffffff', letterSpacing: -0.5, lineHeight: 29 },
  heroSub: { marginTop: 5, fontSize: 12.5, lineHeight: 18, color: '#b6c6d1' },
  heroAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.full,
    backgroundColor: '#99f6e4',
  },
  heroActionGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  heroCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fbbf24',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  caughtUp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  caughtUpIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  journalRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: radius.md },
  journalIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotCol: { width: 12, alignItems: 'center', paddingTop: 5 },
  timelineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primaryBright, borderWidth: 2, borderColor: '#ccfbf1' },
  footerMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.lg, paddingHorizontal: 2 },
  nextShift: { borderRadius: radius.xxl, padding: spacing.xl, overflow: 'hidden' },
  nextShiftTitle: { marginTop: spacing.md, fontSize: 19, fontWeight: '700', color: '#ffffff', letterSpacing: -0.3 },
  nextShiftTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  nextShiftNotes: {
    marginTop: spacing.md,
    fontSize: 12,
    lineHeight: 18,
    color: '#cbd5e1',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radius.md,
    padding: 10,
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateTile: {
    width: 42,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  claimIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
