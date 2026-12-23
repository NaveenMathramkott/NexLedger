import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { can, formatMoney, round2, type Project } from '@nexledger/shared';
import {
  AppBar,
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  ProgressBar,
  Screen,
  SectionTitle,
  Segmented,
  Skeleton,
  StatCard,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useClaims, useProfiles, useProjects, useShifts } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones } from '../theme';

interface ProjectStat {
  spent: number;
  pending: number;
  approvedCount: number;
  pendingCount: number;
  shifts: number;
  staff: Set<string>;
}

export function ProjectsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const projectsQuery = useProjects();
  const claimsQuery = useClaims();
  const shiftsQuery = useShifts();
  const profilesQuery = useProfiles();
  const [filter, setFilter] = useState<'all' | 'active'>('all');

  const currency = activeEntity?.base_currency ?? 'AED';
  const canManage = can(activeRole, 'manage_projects');
  const projects = projectsQuery.data ?? [];
  const claims = claimsQuery.data ?? [];
  const shifts = shiftsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];
  const profileName = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? 'Unknown';

  const projectStats = useMemo(() => {
    const map = new Map<string, ProjectStat>();
    for (const p of projects) {
      map.set(p.id, { spent: 0, pending: 0, approvedCount: 0, pendingCount: 0, shifts: 0, staff: new Set() });
    }
    for (const c of claims) {
      if (!c.project_id) continue;
      const s = map.get(c.project_id);
      if (!s) continue;
      const base = round2(c.gross_amount * c.exchange_rate);
      if (c.status === 'approved' || c.status === 'paid') {
        s.spent += base;
        s.approvedCount += 1;
      } else if (c.status === 'submitted') {
        s.pending += base;
        s.pendingCount += 1;
      }
    }
    for (const sh of shifts) {
      const s = map.get(sh.project_id);
      if (!s) continue;
      s.shifts += 1;
      s.staff.add(sh.staff_id);
    }
    return map;
  }, [claims, projects, shifts]);

  const visible = useMemo(
    () => (filter === 'active' ? projects.filter((p) => p.is_active) : projects),
    [filter, projects],
  );

  const totals = useMemo(() => {
    const budget = projects.reduce((s, p) => s + p.budget_amount, 0);
    let spent = 0;
    let pending = 0;
    for (const s of projectStats.values()) {
      spent += s.spent;
      pending += s.pending;
    }
    return {
      budget: round2(budget),
      spent: round2(spent),
      pending: round2(pending),
      active: projects.filter((p) => p.is_active).length,
      staff: new Set(shifts.map((s) => s.staff_id)).size,
    };
  }, [projectStats, projects, shifts]);

  const loading = projectsQuery.isLoading;

  const renderProject = (project: Project) => {
    const s = projectStats.get(project.id) ?? {
      spent: 0,
      pending: 0,
      approvedCount: 0,
      pendingCount: 0,
      shifts: 0,
      staff: new Set<string>(),
    };
    const used = project.budget_amount > 0 ? Math.min(100, (s.spent / project.budget_amount) * 100) : 0;
    const remaining = round2(project.budget_amount - s.spent);
    const overBudget = remaining < 0;
    const staffList = [...s.staff].slice(0, 4);
    const barTone = overBudget ? 'rose' : used > 80 ? 'amber' : 'teal';

    return (
      <View key={project.id} style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
          <View style={styles.projectIcon}>
            <Feather name="briefcase" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 }}>
              {project.name}
            </Text>
            <Text numberOfLines={1} style={[text.small, { marginTop: 2 }]}>
              {project.client_name}
            </Text>
            {project.location_name ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Feather name="map-pin" size={11} color={colors.muted} />
                <Text numberOfLines={1} style={[text.small, { fontSize: 10.5, flex: 1 }]}>
                  {project.location_name}
                </Text>
              </View>
            ) : null}
          </View>
          <Badge label={project.is_active ? 'Active' : 'Closed'} tone={project.is_active ? 'emerald' : 'slate'} size="sm" />
        </View>

        {/* Budget */}
        <View style={{ marginTop: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
            <View style={{ flex: 1 }}>
              <Text style={[text.overline, { fontSize: 9.5 }]}>Budget used</Text>
              <Text style={{ marginTop: 2, fontSize: 16, fontWeight: '700', color: colors.ink }} numberOfLines={1}>
                {formatMoney(s.spent, currency)}
                <Text style={{ fontSize: 11.5, fontWeight: '500', color: colors.muted }}>
                  {' '}
                  of {formatMoney(project.budget_amount, currency)}
                </Text>
              </Text>
            </View>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: overBudget ? colors.danger : used > 80 ? colors.warning : colors.success,
              }}
            >
              {overBudget ? 'Over budget' : `${used.toFixed(0)}%`}
            </Text>
          </View>
          <ProgressBar pct={used} tone={barTone} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
            <Text style={[text.small, { fontSize: 10.5 }]}>
              {overBudget ? `Over by ${formatMoney(Math.abs(remaining), currency)}` : `${formatMoney(remaining, currency)} remaining`}
            </Text>
            {s.pending > 0 ? (
              <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.warningText }}>
                {formatMoney(s.pending, currency)} pending approval
              </Text>
            ) : null}
          </View>
        </View>

        {/* Mini stats */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.md }}>
          <MiniStat icon="file-text" label="Claims" value={String(s.approvedCount)} sub="approved" />
          <MiniStat icon="calendar" label="Shifts" value={String(s.shifts)} sub="scheduled" />
          <MiniStat icon="users" label="Staff" value={String(s.staff.size)} sub="assigned" />
        </View>

        {staffList.length > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md }}>
            <View style={{ flexDirection: 'row' }}>
              {staffList.map((id, idx) => (
                <View key={id} style={{ marginLeft: idx === 0 ? 0 : -7 }}>
                  <Avatar name={profileName(id)} size={26} />
                </View>
              ))}
            </View>
            <Text numberOfLines={1} style={[text.small, { flex: 1, fontSize: 11 }]}>
              {staffList.map((id) => profileName(id).split(' ')[0]).join(', ')}
              {s.staff.size > staffList.length ? ` +${s.staff.size - staffList.length}` : ''}
            </Text>
          </View>
        ) : null}

        {project.latitude != null || project.longitude != null ? (
          <Text style={[text.mono, { fontSize: 10, color: colors.muted, marginTop: 10 }]}>
            GPS {project.latitude?.toFixed(5) ?? '—'}, {project.longitude?.toFixed(5) ?? '—'}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar
        title="Projects & Campaigns"
        subtitle={activeEntity?.name ?? 'Entity'}
        onBack={() => navigation.goBack()}
        right={
          canManage ? (
            <Pressable
              onPress={() => navigation.navigate('NewProject')}
              style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.82 }]}
            >
              <Feather name="plus" size={15} color="#ffffff" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>New</Text>
            </Pressable>
          ) : undefined
        }
      />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        Track field activations against budget. Approved and paid expense claims roll up into project spend automatically.
      </Text>

      <View style={styles.grid}>
        <StatCard
          label="Active projects"
          value={`${totals.active} / ${projects.length}`}
          icon="briefcase"
          tone="teal"
          loading={loading}
          hint="Open campaigns & retainers"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Total budget"
          value={formatMoney(totals.budget, currency)}
          icon="target"
          tone="indigo"
          loading={loading}
          hint="Across all projects"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Approved spend"
          value={formatMoney(totals.spent, currency)}
          icon="trending-up"
          tone="amber"
          loading={loading}
          hint={
            totals.budget > 0 ? `${((totals.spent / totals.budget) * 100).toFixed(1)}% of total budget used` : 'No budgets set'
          }
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Field team assigned"
          value={String(totals.staff)}
          icon="users"
          tone="sky"
          loading={loading}
          hint={`${shifts.length} shifts · ${formatMoney(totals.pending, currency)} pending`}
          style={{ flexBasis: '47%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<'all' | 'active'>
          value={filter}
          onChange={setFilter}
          options={[
            { label: 'All projects', value: 'all', count: projects.length },
            { label: 'Active', value: 'active', count: totals.active },
          ]}
        />
      </View>

      {projectsQuery.isError ? (
        <ErrorState
          message={projectsQuery.error instanceof Error ? projectsQuery.error.message : undefined}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : loading ? (
        <View style={{ gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={250} radius={20} />
          ))}
        </View>
      ) : visible.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title={projects.length === 0 ? 'No projects yet' : 'No active projects'}
          description={
            projects.length === 0
              ? 'Create your first project or campaign to start assigning shifts and tracking spend against budget.'
              : 'Switch to “All projects” to see closed projects, or create a new campaign.'
          }
          actionLabel={canManage && projects.length === 0 ? 'New project' : undefined}
          onAction={canManage && projects.length === 0 ? () => navigation.navigate('NewProject') : undefined}
        />
      ) : (
        <View style={{ gap: spacing.md }}>{visible.map(renderProject)}</View>
      )}
    </Screen>
  );
}

function MiniStat({ icon, label, value, sub }: { icon: keyof typeof Feather.glyphMap; label: string; value: string; sub: string }) {
  return (
    <View style={styles.miniStat}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Feather name={icon} size={10} color={colors.muted} />
        <Text style={[text.overline, { fontSize: 8.5, letterSpacing: 0.5 }]}>{label}</Text>
      </View>
      <Text style={{ marginTop: 3, fontSize: 14, fontWeight: '700', color: colors.ink }}>{value}</Text>
      <Text style={{ fontSize: 9.5, color: colors.muted }}>{sub}</Text>
    </View>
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
  projectIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: tones.teal.bg,
    borderWidth: 1,
    borderColor: tones.teal.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStat: {
    flex: 1,
    padding: 9,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
});
