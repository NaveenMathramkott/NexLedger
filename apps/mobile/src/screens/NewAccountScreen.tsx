import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ACCOUNT_TYPE_LABELS, ACCOUNT_TYPE_ORDER, accountSchema, can, type AccountType } from '@nexledger/shared';
import { PickerField } from '../components/fields';
import { AppBar, Button, Card, Field, Input, NoAccess, Screen, text } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { useInvalidateAll } from '../lib/queries';
import { colors, radius, spacing } from '../theme';

type Errors = Partial<Record<'code' | 'name' | 'type', string>>;

export function NewAccountScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeRole, activeEntityId, activeEntity } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('expense');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  if (!can(activeRole, 'manage_accounts')) {
    return (
      <Screen>
        <AppBar title="New account" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="chart of accounts management" />
      </Screen>
    );
  }

  const submit = async () => {
    setErrors({});
    const parsed = accountSchema.safeParse({ code, name, type });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as keyof Errors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    if (!activeEntityId) return;
    setSubmitting(true);
    try {
      await api.createAccount(activeEntityId, {
        code: parsed.data.code,
        name: parsed.data.name,
        type: parsed.data.type as AccountType,
      });
      toast.success('Account created', `${parsed.data.code} · ${parsed.data.name}`);
      invalidate();
      navigation.goBack();
    } catch (err) {
      toast.error('Unable to create account', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const typeOptions = ACCOUNT_TYPE_ORDER.map((t) => ({ label: ACCOUNT_TYPE_LABELS[t], value: t }));

  return (
    <Screen>
      <AppBar title="Add ledger account" subtitle={activeEntity?.name ?? 'Chart of accounts'} onBack={() => navigation.goBack()} />

      <View style={styles.tip}>
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primaryDark }}>
          Accounts are scoped to the active entity. Use a code outside the standard chart (e.g. 5040) so reports stay
          tidy.
        </Text>
      </View>

      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 110 }}>
            <Field label="Code" required error={errors.code}>
              <Input
                placeholder="5040"
                value={code}
                onChangeText={(v) => {
                  setCode(v);
                  if (errors.code) setErrors((e) => ({ ...e, code: undefined }));
                }}
                autoCapitalize="characters"
                invalid={Boolean(errors.code)}
              />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Account name" required error={errors.name}>
              <Input
                placeholder="e.g. Marketing & Advertising"
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
                }}
                invalid={Boolean(errors.name)}
              />
            </Field>
          </View>
        </View>

        <PickerField
          label="Account type"
          required
          value={type}
          onChange={(v) => setType(v as AccountType)}
          options={typeOptions}
          error={errors.type}
          sheetTitle="Account type"
        />

        <View style={styles.note}>
          <Text style={text.small}>
            The account type determines how balances roll up: Assets, Liabilities and Equity appear on the Balance Sheet;
            Revenue and Expenses appear on the P&L.
          </Text>
        </View>

        <Button title="Create account" icon="check" size="lg" fullWidth loading={submitting} onPress={() => void submit()} />
        <Button title="Cancel" variant="outline" fullWidth onPress={() => navigation.goBack()} disabled={submitting} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: {
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    marginBottom: spacing.md,
  },
  note: {
    padding: 11,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
