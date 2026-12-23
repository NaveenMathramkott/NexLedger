import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { can, ROLE_DESCRIPTIONS, ROLE_LABELS, type EntityRole, type Permission } from '@nexledger/shared';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { TopBar } from '../components/TopBar';
import { Avatar, Badge, Card, PageHeading, RoleBadge, Screen, SectionTitle, text, type IconName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useRefresh } from '../lib/useRefresh';
import { colors, radius, spacing, tones, type Tone } from '../theme';

interface MoreLink {
  label: string;
  description: string;
  icon: IconName;
  tone: Tone;
  screen?: string;
  permission?: Permission;
  action?: 'switch' | 'signout';
}

const SECTIONS: Array<{ title: string; links: MoreLink[] }> = [
  {
    title: 'Finance',
    links: [
      {
        label: 'Chart of Accounts',
        description: 'Ledger structure with live balances',
        icon: 'list',
        tone: 'teal',
        screen: 'Accounts',
      },
      {
        label: 'Financial Reports',
        description: 'Trial balance, P&L, balance sheet & VAT',
        icon: 'bar-chart-2',
        tone: 'indigo',
        screen: 'Reports',
        permission: 'view_reports',
      },
      {
        label: 'Audit trail',
        description: 'Immutable record of every change',
        icon: 'shield',
        tone: 'sky',
        screen: 'Audit',
        permission: 'view_audit',
      },
    ],
  },
  {
    title: 'Operations',
    links: [
      {
        label: 'Projects & Campaigns',
        description: 'Budgets, field teams and spend',
        icon: 'briefcase',
        tone: 'amber',
        screen: 'Projects',
      },
      {
        label: 'Workforce & Shifts',
        description: 'Schedule, GPS clock-ins and sales',
        icon: 'calendar',
        tone: 'sky',
        screen: 'Workforce',
      },
    ],
  },
  {
    title: 'Workspace',
    links: [
      {
        label: 'Settings & team',
        description: 'Entity profile, members, roles & permissions',
        icon: 'settings',
        tone: 'slate',
        screen: 'Settings',
      },
    ],
  },
];

export function MoreScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntity, memberships, auth, signOut } = useApp();
  const { refreshing, onRefresh } = useRefresh();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const doSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setSignOutOpen(false);
    }
  };

  const allowed = (link: MoreLink) => !link.permission || can(activeRole, link.permission);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar />
      <PageHeading
        overline="Workspace"
        title="More"
        description="Everything else in your entity — finance, operations, team and settings."
      />

      {/* Profile card */}
      <Card style={{ marginBottom: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={auth?.profile.full_name} size={48} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 }}>
              {auth?.profile.full_name ?? 'Team member'}
            </Text>
            <Text numberOfLines={1} style={[text.small, { marginTop: 2 }]}>
              {auth?.profile.email ?? '—'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
              {activeRole ? <RoleBadge role={activeRole} size="sm" /> : null}
              <Badge label={`${activeEntity?.base_currency ?? 'AED'} · ${activeEntity?.name ?? 'Entity'}`} tone="teal" size="sm" />
            </View>
          </View>
        </View>
        {activeRole ? (
          <Text style={[text.small, { marginTop: spacing.md, lineHeight: 18 }]}>{ROLE_DESCRIPTIONS[activeRole]}</Text>
        ) : null}
        <View style={styles.pillRow}>
          {memberships.map((m) => {
            const active = m.entity.id === activeEntity?.id;
            return (
              <View key={m.entity.id} style={[styles.pill, active && { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder }]}>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: active ? colors.primary : colors.muted }}>
                  {m.entity.name} · {ROLE_LABELS[m.role as EntityRole]}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {SECTIONS.map((section) => {
        const links = section.links.filter(allowed);
        if (links.length === 0) return null;
        return (
          <Card key={section.title} style={{ marginBottom: spacing.md }}>
            <SectionTitle title={section.title} />
            <View style={{ gap: 8 }}>
              {links.map((link) => {
                const t = tones[link.tone];
                return (
                  <Pressable
                    key={link.label}
                    onPress={() => link.screen && navigation.navigate(link.screen as never)}
                    style={({ pressed }) => [styles.linkRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                  >
                    <View style={[styles.linkIcon, { backgroundColor: t.bg }]}>
                      <Feather name={link.icon} size={16} color={t.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink }}>{link.label}</Text>
                      <Text style={[text.small, { fontSize: 11, marginTop: 2 }]}>{link.description}</Text>
                    </View>
                    <Feather name="chevron-right" size={17} color={colors.faint} />
                  </Pressable>
                );
              })}
            </View>
          </Card>
        );
      })}

      {/* Sign out */}
      <Card>
        <Pressable
          onPress={() => setSignOutOpen(true)}
          style={({ pressed }) => [styles.linkRow, { paddingHorizontal: 0 }, pressed && { opacity: 0.7 }]}
        >
          <View style={[styles.linkIcon, { backgroundColor: tones.rose.bg }]}>
            <Feather name="log-out" size={16} color={tones.rose.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.dangerText }}>Sign out</Text>
            <Text style={[text.small, { fontSize: 11, marginTop: 2 }]}>Clear cached workspace data from this device</Text>
          </View>
          <Feather name="chevron-right" size={17} color={colors.faint} />
        </Pressable>
      </Card>

      <Text style={[text.small, { fontSize: 10.5, marginTop: spacing.lg, textAlign: 'center' }]}>
        NexLedger Mobile · v1.0.0 · Expo SDK 58
      </Text>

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

const styles = StyleSheet.create({
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.md },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    borderRadius: radius.lg,
  },
  linkIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
