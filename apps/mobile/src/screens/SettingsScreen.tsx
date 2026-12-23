import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  can,
  ENTITY_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type EntityRole,
  type Permission,
} from '@nexledger/shared';
import { ConfirmSheet } from '../components/ConfirmSheet';
import {
  AppBar,
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  RoleBadge,
  Screen,
  SectionTitle,
  Skeleton,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api, type MemberWithProfile } from '../lib/api';
import { formatDate } from '../lib/format';
import { useInvalidateAll, useMembers } from '../lib/queries';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones } from '../theme';

const MATRIX_ROWS: Array<{ permission: Permission; label: string; description: string }> = [
  { permission: 'view_ledger', label: 'View general ledger', description: 'See posted journal entries and account balances.' },
  { permission: 'manage_ledger', label: 'Post journal entries', description: 'Create and post manual double-entry journals.' },
  { permission: 'view_reports', label: 'View financial reports', description: 'Trial balance, P&L, balance sheet and VAT summary.' },
  { permission: 'submit_claims', label: 'Submit expense claims', description: 'Submit reimbursement claims with receipts.' },
  { permission: 'review_claims', label: 'Approve / reject claims', description: 'Review claims; approval auto-posts to the ledger.' },
  { permission: 'mark_claims_paid', label: 'Mark claims paid', description: 'Settle approved staff reimbursements.' },
  { permission: 'manage_projects', label: 'Manage projects', description: 'Create projects and budgets.' },
  { permission: 'manage_shifts', label: 'Manage workforce shifts', description: 'Schedule shifts and update attendance.' },
  { permission: 'manage_accounts', label: 'Manage chart of accounts', description: 'Add new ledger accounts.' },
  { permission: 'manage_members', label: 'Manage members & roles', description: 'Invite users and change entity roles.' },
  { permission: 'view_audit', label: 'View audit trail', description: 'Read the immutable JSONB audit log.' },
  { permission: 'manage_entity', label: 'Manage entity settings', description: 'Entity profile, TRN and base currency.' },
];

export function SettingsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const {
    activeEntity,
    activeRole,
    memberships,
    auth,
    refreshAuth,
    setActiveEntityId,
    signOut,
  } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const { refreshing, onRefresh } = useRefresh();
  const membersQuery = useMembers();
  const members = membersQuery.data ?? [];
  const canManageMembers = can(activeRole, 'manage_members');

  const [roleMember, setRoleMember] = useState<MemberWithProfile | null>(null);
  const [changingRole, setChangingRole] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const changeRole = async (role: EntityRole) => {
    if (!roleMember || changingRole) return;
    if (roleMember.role === role) {
      setRoleMember(null);
      return;
    }
    setChangingRole(true);
    try {
      await api.updateMemberRole(roleMember.id, role);
      toast.success('Role updated', `${roleMember.profile?.full_name ?? 'Member'} is now ${ROLE_LABELS[role]}.`);
      setRoleMember(null);
      await refreshAuth();
      invalidate();
    } catch (err) {
      toast.error('Unable to update role', err instanceof Error ? err.message : undefined);
    } finally {
      setChangingRole(false);
    }
  };

  const doSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setSignOutOpen(false);
    }
  };

  const activeMembers = members.filter((m) => m.is_active).length;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <AppBar
        title="Settings"
        subtitle={activeEntity?.name ?? 'Workspace'}
        onBack={() => navigation.goBack()}
        right={
          <Pressable
            onPress={() => navigation.navigate('CreateEntity', { onboarding: false })}
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.82 }]}
          >
            <Feather name="plus" size={14} color="#ffffff" />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>Entity</Text>
          </Pressable>
        }
      />
      <Text style={[text.small, { marginBottom: spacing.md, marginTop: -4 }]}>
        Entity profile, team roles and environment for the active workspace. Roles are enforced by Postgres RLS.
      </Text>

      {/* Entity profile */}
      <Card style={{ marginBottom: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11, marginBottom: spacing.md }}>
          <View style={styles.entityIcon}>
            <Feather name="briefcase" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 }}>
              {activeEntity?.name ?? 'Entity'}
            </Text>
            <Text style={[text.small, { marginTop: 2 }]}>{activeEntity?.legal_name || 'No legal name set'}</Text>
            {activeRole ? (
              <View style={{ marginTop: 7, flexDirection: 'row' }}>
                <RoleBadge role={activeRole} size="sm" />
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.kvGrid}>
          <KvTile icon="globe" label="Base currency" value={activeEntity?.base_currency ?? '—'} hint="Reports presented in this currency" />
          <KvTile
            icon="shield"
            label="UAE TRN"
            value={activeEntity?.trn_number || 'Not registered'}
            hint={activeEntity?.trn_number ? 'VAT-registered entity' : 'Add a 15-digit TRN for tax invoices'}
            mono
          />
          <KvTile
            icon="map-pin"
            label="Country & VAT"
            value={`${activeEntity?.country_code ?? 'AE'} · ${activeEntity?.default_vat_rate ?? 5}% VAT`}
            hint="Default VAT rate on new claims"
          />
          <KvTile icon="calendar" label="Created" value={formatDate(activeEntity?.created_at)} hint="Entity workspace opened" />
        </View>
      </Card>

      {/* Memberships */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle title={`Your entities (${memberships.length})`} subtitle="Switch workspace or create a new one" icon="layers" />
        <View style={{ gap: 8 }}>
          {memberships.map((m) => {
            const isActive = m.entity.id === activeEntity?.id;
            return (
              <View
                key={m.entity.id}
                style={[styles.entityRow, isActive && { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft }]}
              >
                <View style={[styles.currencyTile, isActive && { backgroundColor: colors.primary }]}>
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: isActive ? '#ffffff' : colors.muted }}>
                    {m.entity.base_currency}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                    {m.entity.name}
                  </Text>
                  <Text numberOfLines={1} style={[text.small, { fontSize: 11, marginTop: 1 }]}>
                    {ROLE_LABELS[m.role]} · {m.entity.trn_number ? `TRN ${m.entity.trn_number}` : 'No TRN'}
                  </Text>
                </View>
                {isActive ? (
                  <Badge label="Active" tone="emerald" icon="check" size="sm" />
                ) : (
                  <Button
                    title="Switch"
                    size="sm"
                    variant="outline"
                    onPress={() => {
                      setActiveEntityId(m.entity.id);
                      toast.info(`Switched to ${m.entity.name}`, `You are ${ROLE_LABELS[m.role]} in this entity.`);
                    }}
                  />
                )}
              </View>
            );
          })}
          {memberships.length === 0 ? (
            <Text style={text.small}>You are not a member of any entity yet.</Text>
          ) : null}
        </View>
      </Card>

      {/* Environment / profile */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle title="Account & environment" icon="database" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: spacing.md }}>
          <Avatar name={auth?.profile.full_name} size={42} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>
              {auth?.profile.full_name ?? 'Signed in'}
            </Text>
            <Text numberOfLines={1} style={[text.small, { fontSize: 11.5 }]}>
              {auth?.profile.email ?? '—'}
            </Text>
          </View>
          <Badge label="Supabase live" tone="emerald" size="sm" />
        </View>
        <Text style={[text.small, { lineHeight: 18 }]}>
          Authentication, row-level security, storage buckets and realtime subscriptions are live. Changes made by mobile
          field staff appear on the web app instantly.
        </Text>
      </Card>

      {/* Team members */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle
          title="Team members & roles"
          subtitle="Roles are per entity — the same person can differ across entities"
          icon="users"
          right={<Badge label={`${activeMembers} active`} tone="slate" />}
        />
        {membersQuery.isError ? (
          <ErrorState
            message={membersQuery.error instanceof Error ? membersQuery.error.message : undefined}
            onRetry={() => void membersQuery.refetch()}
          />
        ) : membersQuery.isLoading ? (
          <View style={{ gap: 8 }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={64} radius={14} />
            ))}
          </View>
        ) : members.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={text.small}>No members in this entity yet.</Text>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {members.map((m) => {
              const isSelf = m.user_id === auth?.profile.id;
              return (
                <View key={m.id} style={styles.memberRow}>
                  <Avatar name={m.profile?.full_name} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '600', color: colors.ink }}>
                        {m.profile?.full_name ?? 'Member'}
                      </Text>
                      {isSelf ? <Badge label="You" tone="teal" size="sm" /> : null}
                      {!m.is_active ? <Badge label="Inactive" tone="slate" size="sm" /> : null}
                    </View>
                    <Text numberOfLines={1} style={[text.small, { fontSize: 11, marginTop: 1 }]}>
                      {m.profile?.email ?? '—'} · joined {formatDate(m.joined_at)}
                    </Text>
                    <Text style={[text.small, { fontSize: 10.5, marginTop: 3, lineHeight: 15 }]}>
                      {ROLE_DESCRIPTIONS[m.role]}
                    </Text>
                    {!canManageMembers ? (
                      <View style={{ marginTop: 6, flexDirection: 'row' }}>
                        <RoleBadge role={m.role} size="sm" />
                      </View>
                    ) : null}
                  </View>
                  {canManageMembers ? (
                    <Pressable
                      onPress={() => m.is_active && setRoleMember(m)}
                      disabled={!m.is_active}
                      style={({ pressed }) => [styles.roleBtn, !m.is_active && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.inkSoft }}>{ROLE_LABELS[m.role]}</Text>
                      <Feather name="chevrons-down" size={13} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
        {!canManageMembers ? (
          <Text style={[text.small, { marginTop: 10, fontSize: 11 }]}>
            Only Owners and Finance Admins can change member roles. You can still create your own new entity above, where
            you become the Owner.
          </Text>
        ) : null}
      </Card>

      {/* Permission matrix */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle
          title="Role permission matrix"
          subtitle="The same matrix powers the UI (can()) and Postgres RLS policies"
          icon="lock"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 4 }}>
          <View style={styles.matrix}>
            <View style={[styles.matrixRow, styles.matrixHead]}>
              <Text style={[styles.matrixCellLabel, styles.matrixHeadText]}>Capability</Text>
              {ENTITY_ROLES.map((r) => (
                <Text key={r} style={[styles.matrixRoleCell, styles.matrixHeadText]} numberOfLines={2}>
                  {ROLE_LABELS[r].replace('Finance ', 'Fin.\n').replace('Project ', 'Proj.\n').replace('Field ', 'Field\n')}
                </Text>
              ))}
            </View>
            {MATRIX_ROWS.map((row, idx) => (
              <View key={row.permission} style={[styles.matrixRow, idx % 2 === 1 && { backgroundColor: colors.surfaceMuted }]}>
                <View style={styles.matrixCellLabel}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink }}>{row.label}</Text>
                  <Text style={{ fontSize: 10, color: colors.muted, marginTop: 1, lineHeight: 14 }}>{row.description}</Text>
                </View>
                {ENTITY_ROLES.map((r) => (
                  <View key={r} style={styles.matrixRoleCell}>
                    {can(r, row.permission) ? (
                      <View style={styles.checkDot}>
                        <Feather name="check" size={11} color={tones.emerald.fg} />
                      </View>
                    ) : (
                      <View style={styles.noDot} />
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </Card>

      {/* Danger zone */}
      <Card>
        <SectionTitle title="Session" icon="log-out" />
        <Text style={[text.small, { marginBottom: spacing.md }]}>
          Signed in as {auth?.profile.email ?? '—'}. Signing out clears cached workspace data from this device.
        </Text>
        <Button title="Sign out" icon="log-out" variant="outline" fullWidth onPress={() => setSignOutOpen(true)} textStyle={{ color: colors.danger }} />
        <Text style={[text.small, { fontSize: 10.5, marginTop: 12, textAlign: 'center' }]}>NexLedger Mobile · v1.0.0</Text>
      </Card>

      {/* Role picker sheet */}
      <Modal visible={Boolean(roleMember)} transparent animationType="slide" onRequestClose={() => { if (!changingRole) setRoleMember(null); }} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (!changingRole) setRoleMember(null); }} />
          <RoleSheetBody
            member={roleMember}
            busy={changingRole}
            onPick={(r) => void changeRole(r)}
            onClose={() => !changingRole && setRoleMember(null)}
          />
        </View>
      </Modal>

      <ConfirmSheet
        visible={signOutOpen}
        title="Sign out of NexLedger?"
        description={`You are signed in as ${auth?.profile.email ?? 'your account'}. You will need to sign in again to access this workspace.`}
        confirmLabel="Sign out"
        icon="log-out"
        tone="rose"
        loading={signingOut}
        onConfirm={() => void doSignOut()}
        onClose={() => setSignOutOpen(false)}
      />
    </Screen>
  );
}

function RoleSheetBody({
  member,
  busy,
  onPick,
  onClose,
}: {
  member: MemberWithProfile | null;
  busy: boolean;
  onPick: (role: EntityRole) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  if (!member) return null;
  return (
    <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
      <View style={styles.handle} />
      <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 }}>
        Change role
      </Text>
      <Text style={[text.small, { marginTop: 3, marginBottom: spacing.md }]}>
        {member.profile?.full_name ?? 'Member'} · {member.profile?.email ?? '—'}
      </Text>
      <View style={{ gap: 8 }}>
        {ENTITY_ROLES.map((r) => {
          const selected = member.role === r;
          return (
            <Pressable
              key={r}
              disabled={busy}
              onPress={() => onPick(r)}
              style={({ pressed }) => [
                styles.roleOption,
                selected && { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
                pressed && { opacity: 0.8 },
                busy && { opacity: 0.6 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>{ROLE_LABELS[r]}</Text>
                <Text style={[text.small, { fontSize: 11, marginTop: 2, lineHeight: 16 }]}>{ROLE_DESCRIPTIONS[r]}</Text>
              </View>
              {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Button title="Cancel" variant="outline" fullWidth onPress={onClose} disabled={busy} style={{ marginTop: spacing.md }} />
    </View>
  );
}

function KvTile({
  icon,
  label,
  value,
  hint,
  mono,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  hint: string;
  mono?: boolean;
}) {
  return (
    <View style={styles.kvTile}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Feather name={icon} size={11} color={colors.muted} />
        <Text style={[text.overline, { fontSize: 9 }]}>{label}</Text>
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[{ marginTop: 5, fontSize: 13, fontWeight: '700', color: colors.ink }, mono ? { fontFamily: 'monospace', fontSize: 11.5 } : null]}
      >
        {value}
      </Text>
      <Text style={[text.small, { fontSize: 10, marginTop: 2, lineHeight: 14 }]}>{hint}</Text>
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
  entityIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kvGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kvTile: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  currencyTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.slateSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    paddingVertical: 18,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  roleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  matrix: {
    minWidth: 560,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  matrixHead: { backgroundColor: colors.navy, borderBottomColor: colors.navy },
  matrixHeadText: { color: '#ffffff' },
  matrixCellLabel: { width: 236, paddingRight: 8 },
  matrixRoleCell: {
    width: 70,
    textAlign: 'center',
    fontSize: 9,
    fontWeight: '700',
    color: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 12,
  },
  checkDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: tones.emerald.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#cbd5e1' },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
});
