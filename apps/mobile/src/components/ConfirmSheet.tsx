import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, tones, type Tone } from '../theme';
import { Button, type IconName } from './ui';

/** Cross-platform confirmation bottom sheet (works on native and web). */
export function ConfirmSheet({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  icon = 'help-circle',
  tone = 'teal',
  loading,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  icon?: IconName;
  tone?: Tone;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const t = tones[tone];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => { if (!loading) onClose(); }} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => !loading && onClose()} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 10 }}>
            <View style={[styles.icon, { backgroundColor: t.bg }]}>
              <Feather name={icon} size={19} color={t.fg} />
            </View>
            <Text style={{ flex: 1, fontSize: 18, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 }}>{title}</Text>
          </View>
          {description ? (
            <Text style={{ fontSize: 13, lineHeight: 19, color: colors.muted, marginBottom: spacing.lg }}>{description}</Text>
          ) : (
            <View style={{ height: spacing.md }} />
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={cancelLabel} variant="outline" onPress={onClose} disabled={loading} style={{ flex: 1 }} />
            <Button
              title={confirmLabel}
              variant={tone === 'rose' ? 'danger' : tone === 'amber' ? 'primary' : 'success'}
              loading={loading}
              onPress={onConfirm}
              style={{ flex: 1.2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
