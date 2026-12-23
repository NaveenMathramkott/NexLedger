import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { can, type AuditLog } from '@nexledger/shared';
import { PickerField } from '../components/fields';
import {
  AppBar,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  NoAccess,
  Screen,
  Skeleton,
  StatCard,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { formatDateTime, relativeTime } from '../lib/format';
import { useAuditLogs, useProfiles } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, type Tone } from '../theme';

const TABLE_LABELS: Record<string, string> = {
  expense_claims: 'Expense claims',
  journal_entries: 'Journal entries',
  accounts: 'Chart of accounts',
  entity_members: 'Members',
  projects: 'Projects',
  workforce_shifts: 'Workforce shifts',
  entities: 'Entities',
};

const ACTION_TONE: Record<string, Tone> = {
  INSERT: 'emerald',
  UPDATE: 'amber',
  DELETE: 'rose',
  APPROVE: 'sky',
};

function tableLabel(name: string): string {
  return TABLE_LABELS[name] ?? name.replace(/_/g, ' ');
}

function prettyJson(value: Record<string, unknown> | null | undefined): string {
  if (!value) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function AuditScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const canView = can(activeRole, 'view_audit');

  const logsQuery = useAuditLogs(canView);
  const profilesQuery = useProfiles();

  const [tableFilter, setTableFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const logs = logsQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];

  const tables = useMemo(() => Array.from(new Set(logs.map((l) => l.table_name))).sort(), [logs]);
  const actions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))).sort(), [logs]);

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      total: logs.length,
      today: logs.filter((l) => l.created_at.startsWith(today)).length,
      actors: new Set(logs.map((l) => l.actor_id).filter(Boolean)).size,
      tables: new Set(logs.map((l) => l.table_name)).size,
    };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (tableFilter !== 'all' && l.table_name !== tableFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!q) return true;
      const actor = profiles.find((p) => p.id === l.actor_id)?.full_name ?? '';
      return `${l.table_name} ${l.action} ${l.record_id} ${actor}`.toLowerCase().includes(q);
    });
  }, [actionFilter, logs, profiles, search, tableFilter]);

  if (!canView) {
    return (
      <Screen>
        <AppBar title="Audit trail" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="the audit trail" />
      </Screen>
    );
  }

  const loading = logsQuery.isLoading;
  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'System / trigger';

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar title="Audit trail" subtitle={activeEntity?.name ?? 'Entity'} onBack={() => navigation.goBack()} />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        An immutable record of every insert, update and approval in this entity — with before/after snapshots for
        compliance.
      </Text>

      <View style={styles.grid}>
        <StatCard
          label="Events recorded"
          value={String(stats.total)}
          icon="activity"
          tone="teal"
          loading={loading}
          hint="Latest 150 entries"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Today"
          value={String(stats.today)}
          icon="clock"
          tone="amber"
          loading={loading}
          hint="Changes since midnight"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Distinct actors"
          value={String(stats.actors)}
          icon="users"
          tone="indigo"
          loading={loading}
          hint="Users or triggers"
          style={{ flexBasis: '47%' }}
        />
        <StatCard
          label="Tables monitored"
          value={String(stats.tables)}
          icon="database"
          tone="sky"
          loading={loading}
          hint="Claims, journals, accounts…"
          style={{ flexBasis: '47%' }}
        />
      </View>

      <View style={{ marginTop: spacing.lg, gap: 10, marginBottom: spacing.md }}>
        <View style={styles.searchWrap}>
          <Feather name="search" size={15} color={colors.muted} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search actor, table, record ID…"
            autoCapitalize="none"
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Feather name="x" size={15} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <PickerField
              value={tableFilter}
              onChange={setTableFilter}
              options={[
                { label: 'All tables', value: 'all' },
                ...tables.map((t) => ({ label: tableLabel(t), value: t })),
              ]}
              sheetTitle="Filter by table"
            />
          </View>
          <View style={{ flex: 1 }}>
            <PickerField
              value={actionFilter}
              onChange={setActionFilter}
              options={[
                { label: 'All actions', value: 'all' },
                ...actions.map((a) => ({ label: a, value: a })),
              ]}
              sheetTitle="Filter by action"
            />
          </View>
        </View>
      </View>

      {logsQuery.isError ? (
        <ErrorState
          message={logsQuery.error instanceof Error ? logsQuery.error.message : undefined}
          onRetry={() => void logsQuery.refetch()}
        />
      ) : loading ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={84} radius={18} />
          ))}
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="shield"
          title={logs.length === 0 ? 'No audit events yet' : 'No events match these filters'}
          description={
            logs.length === 0
              ? 'Actions like submitting claims, approving expenses and posting journals are recorded here automatically.'
              : 'Try clearing the search or choosing a different table or action.'
          }
        />
      ) : (
        <View style={{ gap: 9 }}>
          {filtered.map((log) => {
            const actor = profiles.find((p) => p.id === log.actor_id);
            return (
              <Pressable
                key={log.id}
                onPress={() => setSelected(log)}
                style={({ pressed }) => [styles.row, pressed && { borderColor: '#99f6e4', backgroundColor: '#fbfefe' }]}
              >
                <Avatar name={actor?.full_name ?? 'System'} size={34} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Badge label={log.action} tone={ACTION_TONE[log.action] ?? 'slate'} size="sm" />
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.ink }} numberOfLines={1}>
                      {tableLabel(log.table_name)}
                    </Text>
                  </View>
                  <Text style={[text.small, { marginTop: 3, fontSize: 11 }]} numberOfLines={1}>
                    {actor?.full_name ?? 'System / trigger'} · {relativeTime(log.created_at)}
                  </Text>
                  <Text style={[text.mono, { marginTop: 2, fontSize: 9.5, color: colors.faint }]} numberOfLines={1}>
                    {log.record_id}
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color={colors.faint} />
              </Pressable>
            );
          })}
        </View>
      )}

      <AuditDetailSheet log={selected} actorName={selected ? profileName(selected.actor_id) : ''} onClose={() => setSelected(null)} />
    </Screen>
  );
}

function AuditDetailSheet({ log, actorName, onClose }: { log: AuditLog | null; actorName: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  if (!log) return null;
  const oldJson = prettyJson(log.old_data);
  const newJson = prettyJson(log.new_data);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Badge label={log.action} tone={ACTION_TONE[log.action] ?? 'slate'} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>{tableLabel(log.table_name)}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
                <Feather name="x" size={17} color={colors.inkSoft} />
              </Pressable>
            </View>

            <View style={styles.detailBox}>
              <DetailLine label="Actor" value={actorName || 'System / trigger'} />
              <DetailLine label="Record ID" value={log.record_id} mono />
              <DetailLine label="Timestamp" value={formatDateTime(log.created_at)} />
              <DetailLine label="Event ID" value={log.id} mono last />
            </View>

            <Text style={[text.overline, { marginTop: spacing.lg, marginBottom: 8 }]}>Before snapshot</Text>
            {oldJson ? (
              <View style={styles.jsonBox}>
                <Text style={styles.jsonText}>{oldJson}</Text>
              </View>
            ) : (
              <View style={styles.emptyJson}>
                <Text style={text.small}>No prior snapshot (new record or not applicable).</Text>
              </View>
            )}

            <Text style={[text.overline, { marginTop: spacing.lg, marginBottom: 8 }]}>After snapshot</Text>
            {newJson ? (
              <View style={[styles.jsonBox, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
                <Text style={styles.jsonText}>{newJson}</Text>
              </View>
            ) : (
              <View style={styles.emptyJson}>
                <Text style={text.small}>No new snapshot recorded.</Text>
              </View>
            )}
          </ScrollView>
          <Button title="Close" variant="outline" fullWidth onPress={onClose} style={{ marginTop: spacing.md }} />
        </View>
      </View>
    </Modal>
  );
}

function DetailLine({ label, value, mono, last }: { label: string; value: string; mono?: boolean; last?: boolean }) {
  return (
    <View
      style={{
        paddingVertical: 8,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.borderSoft,
      }}
    >
      <Text style={[text.small, { fontSize: 10.5 }]}>{label}</Text>
      <Text
        selectable
        style={[
          { marginTop: 2, fontSize: 12.5, fontWeight: '600', color: colors.ink },
          mono ? { fontFamily: 'monospace', fontSize: 11 } : null,
        ]}
      >
        {value}
      </Text>
    </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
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
  detailBox: {
    marginTop: spacing.md,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  jsonBox: {
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  jsonText: { fontFamily: 'monospace', fontSize: 10.5, lineHeight: 16, color: colors.inkSoft },
  emptyJson: {
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
});
