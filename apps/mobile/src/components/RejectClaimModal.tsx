import { Feather } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMoney, type ExpenseClaim } from '@nexledger/shared';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { useInvalidateAll } from '../lib/queries';
import { colors, radius, spacing } from '../theme';
import { Button, Input } from './ui';

/**
 * Bottom-sheet modal that collects a rejection reason and calls reject_claim
 * through the expense_claims update policy. Used from Approvals and from the
 * claim detail screen.
 */
export function RejectClaimModal({
  claim,
  visible,
  onClose,
}: {
  claim: ExpenseClaim | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { activeEntityId, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setReason('');
      setError('');
    }
  }, [visible, claim?.id]);

  const submit = async () => {
    if (!claim || !activeEntityId || !auth || busy) return;
    if (reason.trim().length < 4) {
      setError('Please give the submitter a clear reason (min 4 characters).');
      return;
    }
    setBusy(true);
    try {
      await api.rejectClaim(activeEntityId, claim.id, auth.profile.id, reason);
      toast.success('Claim rejected', 'The submitter can see your reason. No ledger entry was created.');
      invalidate();
      onClose();
    } catch (err) {
      toast.error('Unable to reject claim', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible && Boolean(claim)} transparent animationType="slide" onRequestClose={() => { if (!busy) onClose(); }} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => !busy && onClose()} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <View style={styles.icon}>
              <Feather name="x-circle" size={19} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 }}>Reject expense claim</Text>
              <Text style={{ marginTop: 2, fontSize: 12, color: colors.muted }}>
                {claim ? `${claim.title} · ${formatMoney(claim.gross_amount, claim.currency)}` : ''}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12.5, lineHeight: 18, color: colors.muted, marginBottom: spacing.md }}>
            The claim is returned to the submitter with your reason. No ledger entry will be created.
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 }}>
            Reason for rejection <Text style={{ color: colors.danger }}>*</Text>
          </Text>
          <Input
            value={reason}
            onChangeText={(v) => {
              setReason(v);
              if (error) setError('');
            }}
            placeholder="e.g. Receipt is unreadable. Please resubmit a clear photo showing the merchant and amount."
            multiline
            invalid={Boolean(error)}
            autoFocus
          />
          {error ? <Text style={{ marginTop: 6, fontSize: 11.5, color: colors.dangerText, fontWeight: '500' }}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.lg }}>
            <Button title="Cancel" variant="outline" onPress={onClose} disabled={busy} style={{ flex: 1 }} />
            <Button title="Reject claim" variant="danger" icon="x-circle" onPress={() => void submit()} loading={busy} style={{ flex: 1.2 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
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
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
