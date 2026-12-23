import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ROLE_LABELS } from '@nexledger/shared';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { colors, radius, spacing } from '../theme';
import { IconButton } from './ui';

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <LinearGradient
      colors={['#2dd4bf', '#0d9488', '#047857']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Feather name="trending-up" size={size * 0.5} color="#ffffff" />
    </LinearGradient>
  );
}

/**
 * Compact app bar shown on top-level tab screens: brand on the left and an
 * entity switcher pill on the right. Tapping the pill opens a bottom sheet
 * listing every entity membership the signed-in user belongs to.
 */
export function TopBar({ showBrand = true }: { showBrand?: boolean }) {
  const navigation = useNavigation<NavigationProp<any>>();
  const { memberships, activeEntity, activeRole, setActiveEntityId } = useApp();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const switchEntity = (id: string) => {
    setOpen(false);
    if (id === activeEntity?.id) return;
    const target = memberships.find((m) => m.entity.id === id);
    setActiveEntityId(id);
    if (target) toast.info(`Switched to ${target.entity.name}`, `You are ${ROLE_LABELS[target.role]} in this entity.`);
  };

  return (
    <>
      <View style={styles.bar}>
        {showBrand ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 0 }}>
            <BrandMark size={34} />
            <View>
              <Text style={styles.brand}>NexLedger</Text>
              <Text style={styles.brandSub}>FINANCE & WORKFORCE</Text>
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <Pressable
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.entityPill, pressed && { opacity: 0.75 }]}
        >
          <View style={styles.dot} />
          <Text numberOfLines={1} style={styles.entityName}>
            {activeEntity?.name ?? 'Select entity'}
          </Text>
          <Feather name="chevrons-down" size={13} color={colors.muted} />
        </Pressable>
      </View>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Switch entity</Text>
                <Text style={styles.sheetSub}>Each entity has its own books, chart of accounts and team.</Text>
              </View>
              <IconButton icon="x" size={34} onPress={() => setOpen(false)} />
            </View>

            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {memberships.map((m) => {
                const active = m.entity.id === activeEntity?.id;
                return (
                  <Pressable
                    key={m.entity.id}
                    onPress={() => switchEntity(m.entity.id)}
                    style={({ pressed }) => [
                      styles.entityRow,
                      active && { borderColor: '#99f6e4', backgroundColor: '#f0fdfa' },
                      pressed && !active && { backgroundColor: colors.surfaceMuted },
                    ]}
                  >
                    <View style={[styles.currencyTile, active && { backgroundColor: colors.primary }]}>
                      <Text style={[styles.currencyText, active && { color: '#ffffff' }]}>{m.entity.base_currency}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.entityRowName} numberOfLines={1}>
                        {m.entity.name}
                      </Text>
                      <Text style={styles.entityRowSub} numberOfLines={1}>
                        {ROLE_LABELS[m.role]} · {m.entity.trn_number ? `TRN ${m.entity.trn_number}` : 'No TRN'}
                      </Text>
                    </View>
                    {active ? (
                      <View style={styles.activeMark}>
                        <Feather name="check" size={13} color={colors.primary} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable
              onPress={() => {
                setOpen(false);
                navigation.navigate('CreateEntity');
              }}
              style={({ pressed }) => [styles.newEntityBtn, pressed && { opacity: 0.8 }]}
            >
              <Feather name="plus" size={16} color={colors.primary} />
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.primary }}>Create a new entity</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: spacing.md,
  },
  brand: { fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: -0.3, lineHeight: 19 },
  brandSub: { fontSize: 7.8, fontWeight: '700', letterSpacing: 1.2, color: colors.muted, marginTop: 1 },
  entityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 11,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 190,
    flexShrink: 1,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  entityName: { fontSize: 12.5, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  sheetSub: { marginTop: 3, fontSize: 12, color: colors.muted, lineHeight: 17, maxWidth: 280 },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  currencyTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.slateSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyText: { fontSize: 11, fontWeight: '700', color: colors.inkSoft },
  entityRowName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  entityRowSub: { marginTop: 2, fontSize: 11.5, color: colors.muted },
  activeMark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newEntityBtn: {
    marginTop: 8,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
});
