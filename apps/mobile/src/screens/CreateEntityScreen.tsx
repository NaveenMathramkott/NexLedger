import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CURRENCIES, entitySchema } from '@nexledger/shared';
import { PickerField } from '../components/fields';
import { BrandMark } from '../components/TopBar';
import { Button, Card, Field, Input, Screen } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing } from '../theme';

type Errors = Partial<Record<'name' | 'legal_name' | 'base_currency' | 'trn_number', string>>;

export function CreateEntityScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const route = useRoute<RouteProp<RootStackParamList, 'CreateEntity'>>();
  const onboarding = Boolean(route.params?.onboarding);
  const { createEntity, signOut, auth } = useApp();
  const toast = useToast();

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [currency, setCurrency] = useState('AED');
  const [trn, setTrn] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const currencyOptions = CURRENCIES.map((c) => ({ label: `${c.code} — ${c.label}`, value: c.code, hint: `1 AED ≈ ${c.perAed} ${c.code}` }));

  const submit = async () => {
    setErrors({});
    const parsed = entitySchema.safeParse({
      name,
      legal_name: legalName,
      base_currency: currency,
      trn_number: trn.replace(/\s+/g, ''),
      country_code: 'AE',
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as keyof Errors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setSubmitting(true);
    try {
      await createEntity({
        name: parsed.data.name,
        legal_name: parsed.data.legal_name,
        base_currency: parsed.data.base_currency,
        trn_number: parsed.data.trn_number || undefined,
        country_code: 'AE',
        default_vat_rate: 5,
      });
      toast.success('Entity created', 'A standard UAE chart of accounts (11 accounts) was seeded automatically.');
      if (!onboarding) navigation.goBack();
    } catch (err) {
      toast.error('Unable to create entity', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const form = (
    <>
      <View style={styles.heroCard}>
        <View style={styles.heroIcon}>
          <Feather name={onboarding ? 'briefcase' : 'plus-square'} size={22} color="#5eead4" />
        </View>
        <Text style={styles.heroTitle}>{onboarding ? 'Set up your first entity' : 'Create a new entity'}</Text>
        <Text style={styles.heroText}>
          {onboarding
            ? 'You’re signed in, but you don’t belong to any entity yet. Create one to start your VAT-ready books — you become its Owner.'
            : 'You become the Owner and a standard UAE chart of accounts (11 accounts, VAT-ready) is seeded automatically for the new set of books.'}
        </Text>
        <View style={styles.heroPoints}>
          {['11 standard accounts', '5% UAE VAT ready', 'Isolated books & team'].map((p) => (
            <View key={p} style={styles.heroPoint}>
              <Feather name="check-circle" size={12} color="#5eead4" />
              <Text style={{ fontSize: 11.5, color: '#cbd5e1', fontWeight: '500' }}>{p}</Text>
            </View>
          ))}
        </View>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Field label="Entity name" required error={errors.name}>
          <Input
            placeholder="e.g. Pulse Event Activations"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
            }}
            autoCapitalize="words"
          />
        </Field>

        <Field label="Legal name" hint="Optional — used on tax invoices and statements.">
          <Input placeholder="e.g. Pulse Event Activations LLC" value={legalName} onChangeText={setLegalName} autoCapitalize="words" />
        </Field>

        <PickerField
          label="Base currency"
          required
          value={currency}
          onChange={(v) => setCurrency(v)}
          options={currencyOptions}
          sheetTitle="Base currency"
          hint="All reports for this entity are presented in its base currency."
        />

        <Field label="UAE TRN" error={errors.trn_number} hint="Optional — 15 digits, printed on VAT tax invoices.">
          <Input
            placeholder="100234567800003"
            value={trn}
            onChangeText={(v) => {
              setTrn(v);
              if (errors.trn_number) setErrors((e) => ({ ...e, trn_number: undefined }));
            }}
            keyboardType="number-pad"
            maxLength={15}
          />
        </Field>

        <View style={styles.noteBox}>
          <Feather name="info" size={14} color={colors.primary} />
          <Text style={{ flex: 1, fontSize: 11.5, lineHeight: 17, color: colors.muted }}>
            Standard accounts include Bank, AR, Input VAT, Staff Payable, AP, Output VAT, Equity, Revenue, Wages, Travel and
            Supplies. You can add more accounts after creation.
          </Text>
        </View>

        <Button
          title={onboarding ? 'Create entity & open workspace' : 'Create entity'}
          icon="check"
          size="lg"
          fullWidth
          loading={submitting}
          onPress={() => void submit()}
          style={{ marginTop: 4 }}
        />
      </Card>
    </>
  );

  if (onboarding) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="dark" />
        <SafeAreaView edges={['top']} style={{ flex: 1 }}>
          <View style={styles.onboardingBar}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <BrandMark size={34} />
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>NexLedger</Text>
                <Text style={{ fontSize: 9, fontWeight: '600', color: colors.muted }}>{auth?.profile.email}</Text>
              </View>
            </View>
            <Pressable onPress={() => void signOut()} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Feather name="log-out" size={14} color={colors.muted} />
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.muted }}>Sign out</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 36 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {form}
          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <Screen>
      <StatusBar style="dark" />
      <View style={styles.modalHeader}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.backBtn}>
          <Feather name="x" size={19} color={colors.ink} />
        </Pressable>
        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>New entity</Text>
        <View style={{ width: 38 }} />
      </View>
      {form}
    </Screen>
  );
}

const styles = StyleSheet.create({
  onboardingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(45,212,191,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(94,234,212,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroTitle: { fontSize: 21, fontWeight: '700', color: '#ffffff', letterSpacing: -0.4 },
  heroText: { marginTop: 7, fontSize: 13, lineHeight: 19, color: '#b6c6d1' },
  heroPoints: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: spacing.md },
  heroPoint: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  noteBox: {
    flexDirection: 'row',
    gap: 9,
    padding: 11,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
});
