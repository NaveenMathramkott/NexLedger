import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { can, formatMoney, SHIFT_STATUSES, type ShiftStatus, type WorkforceShift } from '@nexledger/shared';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { PickerField } from '../components/fields';
import {
  AppBar,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
  Segmented,
  ShiftStatusBadge,
  Skeleton,
  StatCard,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDate, formatDateTime, formatTime } from '../lib/format';
import { captureLocation } from '../lib/location';
import { useInvalidateAll, useMembers, useProfiles, useProjects, useShifts } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing } from '../theme';

type Scope = 'upcoming' | 'all';

function statusLabel(status: ShiftStatus): string {
  return status === 'checked_in' ? 'Checked in' : status.charAt(0).toUpperCase() + status.slice(1);
}

export function WorkforceScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity, activeEntityId, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const { refreshing, onRefresh } = useRefresh();

  const canManage = can(activeRole, 'manage_shifts');
  const isStaff = activeRole === 'field_staff';
  const userId = auth?.profile.id;

  const shiftsQuery = useShifts();
  const projectsQuery = useProjects();
  const profilesQuery = useProfiles();
  const membersQuery = useMembers(canManage);

  const [scope, setScope] = useState<Scope>('upcoming');
  const [statusFilter, setStatusFilter] = useState<'all' | ShiftStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelShift, setCancelShift] = useState<WorkforceShift | null>(null);

  const shifts = shiftsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const currency = activeEntity?.base_currency ?? 'AED';

  const profileName = (id?: string | null) => {
    const p = profiles.find((x) => x.id === id);
    if (p) return p.full_name;
    const m = members.find((x) => x.user_id === id);
    return m?.profile?.full_name ?? 'Team member';
  };
  const projectOf = (id: string) => projects.find((p) => p.id === id);

  const visibleShifts = useMemo(() => {
    let list = isStaff ? shifts.filter((s) => s.staff_id === userId) : shifts;
    if (scope === 'upcoming') list = list.filter((s) => s.status === 'scheduled' || s.status === 'checked_in');
    if (statusFilter !== 'all') list = list.filter((s) => s.status === statusFilter);
    const order: Record<ShiftStatus, number> = { checked_in: 0, scheduled: 1, completed: 2, cancelled: 3 };
    return [...list].sort(
      (a, b) =>
        order[a.status] - order[b.status] ||
        (scope === 'upcoming'
          ? a.start_time.localeCompare(b.start_time)
          : b.start_time.localeCompare(a.start_time)),
    );
  }, [isStaff, scope, shifts, statusFilter, userId]);

  const stats = useMemo(() => {
    const base = isStaff ? shifts.filter((s) => s.staff_id === userId) : shifts;
    const scheduled = base.filter((s) => s.status === 'scheduled').length;
    const active = base.filter((s) => s.status === 'checked_in').length;
    const completed = base.filter((s) => s.status === 'completed');
    const sales = completed.reduce((s, x) => s + Number(x.sales_reported || 0), 0);
    const hours = completed.reduce(
      (s, x) => s + Math.max(0, (new Date(x.end_time).getTime() - new Date(x.start_time).getTime()) / 3_600_000),
      0,
    );
    return {
      scheduled,
      active,
      completed: completed.length,
      sales,
      hours,
      staff: new Set(base.map((s) => s.staff_id)).size,
    };
  }, [isStaff, shifts, userId]);

  const updateStatus = async (shift: WorkforceShift, status: ShiftStatus) => {
    if (busyId) return;
    setBusyId(shift.id);
    try {
      let coords = null;
      if (status === 'checked_in' || status === 'completed') {
        coords = await captureLocation();
      }
      await api.updateShiftStatus(shift.id, status, coords);
      const messages: Record<ShiftStatus, string> = {
        scheduled: 'Shift rescheduled',
        checked_in: coords ? 'Clocked in — GPS captured' : 'Clocked in — location unavailable',
        completed: coords ? 'Shift completed — GPS captured' : 'Shift completed',
        cancelled: 'Shift cancelled',
      };
      toast.success(messages[status]);
      invalidate();
    } catch (err) {
      toast.error('Unable to update shift', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
      setCancelShift(null);
    }
  };

  const loading = shiftsQuery.isLoading;
  const allShiftsCount = isStaff ? shifts.filter((s) => s.staff_id === userId).length : shifts.length;

  const renderShift = (shift: WorkforceShift) => {
    const project = projectOf(shift.project_id);
    const isOwn = shift.staff_id === userId;
    const staffName = profileName(shift.staff_id);
    const busy = busyId === shift.id;
    const canClock = (canManage || isOwn) && (shift.status === 'scheduled' || shift.status === 'checked_in');
    const d = new Date(shift.shift_date);
    const monthShort = Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short' });
    const dayNum = Number.isNaN(d.getTime()) ? '' : d.getDate();

    return (
      <View key={shift.id} style={[styles.card, shift.status === 'cancelled' && { opacity: 0.72 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
          <View style={styles.dateTile}>
            <Text style={styles.dateMonth}>{monthShort.toUpperCase()}</Text>
            <Text style={styles.dateDay}>{dayNum}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 }}>
              {project?.name ?? 'Project'}
            </Text>
            <Text numberOfLines={1} style={[text.small, { marginTop: 2 }]}>
              {formatDate(shift.shift_date)} · {formatTime(shift.start_time)}–{formatTime(shift.end_time)}
            </Text>
            {project?.location_name ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Feather name="map-pin" size={11} color={colors.muted} />
                <Text numberOfLines={1} style={[text.small, { fontSize: 10.5, flex: 1 }]}>
                  {project.location_name}
                </Text>
              </View>
            ) : null}
          </View>
          <ShiftStatusBadge status={shift.status} size="sm" />
        </View>

        {!isStaff || !isOwn ? (
          <View style={styles.staffRow}>
            <Avatar name={staffName} size={24} />
            <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontWeight: '600', color: colors.inkSoft }}>
              {staffName}
            </Text>
            {!isOwn ? <Text style={[text.small, { fontSize: 10.5 }]}>Assigned</Text> : null}
          </View>
        ) : null}

        {shift.field_notes ? (
          <View style={styles.notes}>
            <Feather name="message-square" size={12} color={colors.muted} />
            <Text style={[text.small, { flex: 1, lineHeight: 17 }]}>{shift.field_notes}</Text>
          </View>
        ) : null}

        {/* GPS attendance */}
        {shift.clock_in_at || shift.clock_out_at ? (
          <View style={styles.attendance}>
            {shift.clock_in_at ? (
              <View style={styles.attendanceRow}>
                <Feather name="log-in" size={12} color={colors.primary} />
                <Text style={[text.small, { flex: 1, fontSize: 11 }]}>
                  In {formatDateTime(shift.clock_in_at)}
                </Text>
                {shift.clock_in_lat != null && shift.clock_in_lng != null ? (
                  <Text style={[text.mono, { fontSize: 9.5, color: colors.primary }]}>GPS ✓</Text>
                ) : null}
              </View>
            ) : null}
            {shift.clock_out_at ? (
              <View style={styles.attendanceRow}>
                <Feather name="log-out" size={12} color={colors.success} />
                <Text style={[text.small, { flex: 1, fontSize: 11 }]}>
                  Out {formatDateTime(shift.clock_out_at)}
                </Text>
                {shift.clock_out_lat != null && shift.clock_out_lng != null ? (
                  <Text style={[text.mono, { fontSize: 9.5, color: colors.success }]}>GPS ✓</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {shift.status === 'completed' && Number(shift.sales_reported) > 0 ? (
          <View style={styles.salesRow}>
            <Feather name="trending-up" size={13} color={colors.infoText} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.infoText }}>
              Sales reported: {formatMoney(Number(shift.sales_reported), currency)}
            </Text>
          </View>
        ) : null}

        {canClock || (canManage && shift.status !== 'completed' && shift.status !== 'cancelled') ? (
          <View style={styles.actions}>
            {shift.status === 'scheduled' && canClock ? (
              <Button
                title={isOwn ? 'Clock in' : 'Check in'}
                icon="log-in"
                size="sm"
                loading={busy}
                disabled={Boolean(busyId) && !busy}
                onPress={() => void updateStatus(shift, 'checked_in')}
                style={{ flex: 1 }}
              />
            ) : null}
            {shift.status === 'checked_in' && canClock ? (
              <Button
                title={isOwn ? 'Clock out & complete' : 'Complete shift'}
                icon="log-out"
                variant="success"
                size="sm"
                loading={busy}
                disabled={Boolean(busyId) && !busy}
                onPress={() => void updateStatus(shift, 'completed')}
                style={{ flex: 1.4 }}
              />
            ) : null}
            {canManage && shift.status !== 'completed' && shift.status !== 'cancelled' ? (
              <Button
                title="Cancel"
                icon="x-circle"
                variant="outline"
                size="sm"
                disabled={Boolean(busyId)}
                onPress={() => setCancelShift(shift)}
                style={{ flex: 0.9 }}
                textStyle={{ color: colors.danger }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar
        title={isStaff ? 'My Shifts' : 'Workforce & Shifts'}
        subtitle={activeEntity?.name ?? 'Entity'}
        onBack={() => navigation.goBack()}
        right={
          canManage ? (
            <Pressable
              onPress={() => navigation.navigate('NewShift')}
              style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.82 }]}
            >
              <Feather name="plus" size={15} color="#ffffff" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>Schedule</Text>
            </Pressable>
          ) : undefined
        }
      />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        {isStaff
          ? 'Your assigned activations. Clock in from site, capture GPS attendance and track reported sales.'
          : `Schedule field teams across projects, monitor GPS clock-ins and see sales reported from completed shifts in ${currency}.`}
      </Text>

      <View style={styles.grid}>
        <StatCard
          label="Scheduled"
          value={String(stats.scheduled)}
          icon="calendar"
          tone="amber"
          loading={loading}
          hint="Awaiting check-in"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="On shift now"
          value={String(stats.active)}
          icon="map-pin"
          tone="teal"
          loading={loading}
          hint="Checked in from the field"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Completed shifts"
          value={String(stats.completed)}
          icon="check-circle"
          tone="indigo"
          loading={loading}
          hint={`${stats.hours.toFixed(1)} scheduled hours logged`}
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Field sales reported"
          value={formatMoney(stats.sales, currency)}
          icon="trending-up"
          tone="sky"
          loading={loading}
          hint={isStaff ? 'From your completed shifts' : `${stats.staff} team member${stats.staff === 1 ? '' : 's'} scheduled`}
          style={{ flexBasis: '47%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<Scope>
          value={scope}
          onChange={setScope}
          options={[
            { label: 'Upcoming & active', value: 'upcoming' },
            { label: 'All history', value: 'all', count: allShiftsCount },
          ]}
        />
      </View>

      <PickerField
        label="Status filter"
        value={statusFilter}
        onChange={(v) => setStatusFilter(v as 'all' | ShiftStatus)}
        options={[
          { label: 'All statuses', value: 'all' },
          ...SHIFT_STATUSES.map((s) => ({ label: statusLabel(s), value: s })),
        ]}
        sheetTitle="Filter by shift status"
        style={{ marginBottom: spacing.md }}
      />

      {shiftsQuery.isError ? (
        <ErrorState
          message={shiftsQuery.error instanceof Error ? shiftsQuery.error.message : undefined}
          onRetry={() => void shiftsQuery.refetch()}
        />
      ) : loading ? (
        <View style={{ gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={160} radius={20} />
          ))}
        </View>
      ) : visibleShifts.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={scope === 'upcoming' ? 'No upcoming shifts' : 'No shifts match these filters'}
          description={
            scope === 'upcoming'
              ? canManage
                ? 'Schedule a shift to assign a team member to a project activation.'
                : 'Your manager will assign your next activation here.'
              : 'Try switching to “Upcoming & active” or clearing the status filter.'
          }
          actionLabel={canManage && scope === 'upcoming' ? 'Schedule shift' : undefined}
          onAction={canManage && scope === 'upcoming' ? () => navigation.navigate('NewShift') : undefined}
        />
      ) : (
        <View style={{ gap: spacing.md }}>{visibleShifts.map(renderShift)}</View>
      )}

      <ConfirmSheet
        visible={Boolean(cancelShift)}
        title="Cancel this shift?"
        description={
          cancelShift
            ? `${projectOf(cancelShift.project_id)?.name ?? 'Project'} · ${formatDate(cancelShift.shift_date)}. The staff member will no longer see it as an active assignment.`
            : undefined
        }
        confirmLabel="Cancel shift"
        cancelLabel="Keep shift"
        icon="x-circle"
        tone="rose"
        loading={Boolean(busyId)}
        onConfirm={() => {
          if (cancelShift) void updateStatus(cancelShift, 'cancelled');
        }}
        onClose={() => setCancelShift(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  dateTile: {
    width: 44,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateMonth: { fontSize: 8.5, fontWeight: '700', letterSpacing: 0.6, color: colors.primary },
  dateDay: { fontSize: 17, fontWeight: '700', color: colors.primaryDark, lineHeight: 20 },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: spacing.md,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  notes: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  attendance: {
    gap: 6,
    marginTop: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  attendanceRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  salesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: colors.infoBorder,
  },
  actions: { flexDirection: 'row', gap: 8, marginTop: spacing.md },
});
