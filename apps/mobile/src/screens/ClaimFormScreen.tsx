import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute, type NavigationProp, type RouteProp } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  claimSchema,
  CURRENCIES,
  formatMoney,
  formatRate,
  indicativeRate,
  round2,
  round6,
} from '@nexledger/shared';
import { DateField, PickerField } from '../components/fields';
import { AppBar, Button, Card, Field, Input, Screen, text } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api, type ReceiptUpload } from '../lib/api';
import { todayInput } from '../lib/format';
import { useAccounts, useInvalidateAll, useProjects } from '../lib/queries';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, spacing, tones } from '../theme';

type Errors = Partial<
  Record<'title' | 'expense_account_id' | 'expense_date' | 'exchange_rate' | 'gross_amount' | 'vat_amount' | 'project_id', string>
>;

interface PickedReceipt extends ReceiptUpload {
  fileSize?: number;
}

export function ClaimFormScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ClaimForm'>>();
  const { activeEntity, activeEntityId, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();

  const accountsQuery = useAccounts();
  const projectsQuery = useProjects();
  const accounts = accountsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  const baseCurrency = activeEntity?.base_currency ?? 'AED';
  const vatRate = activeEntity?.default_vat_rate ?? 5;
  const expenseAccounts = useMemo(() => accounts.filter((a) => a.type === 'expense' && a.is_active), [accounts]);

  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [projectId, setProjectId] = useState(route.params?.projectId ?? '');
  const [expenseAccountId, setExpenseAccountId] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayInput());
  const [currency, setCurrency] = useState(baseCurrency);
  const [rateInput, setRateInput] = useState('1');
  const [grossInput, setGrossInput] = useState('');
  const [vatInput, setVatInput] = useState('');
  const [vatManual, setVatManual] = useState(false);
  const [receipt, setReceipt] = useState<PickedReceipt | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const clearError = (key: keyof Errors) => {
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const grossNum = Number(grossInput) || 0;
  const vatNum = Number(vatInput) || 0;
  const rateNum = Number(rateInput) || 0;
  const netNum = round2(Math.max(0, grossNum - vatNum));
  const netBase = rateNum > 0 ? round2(grossNum * rateNum) : 0;

  const changeCurrency = (next: string) => {
    setCurrency(next);
    setRateInput(String(indicativeRate(next, baseCurrency)));
    clearError('exchange_rate');
  };

  const changeGross = (value: string) => {
    setGrossInput(value);
    clearError('gross_amount');
    clearError('vat_amount');
    if (vatManual) return;
    const n = Number(value) || 0;
    setVatInput(n > 0 ? String(round2((n * vatRate) / (100 + vatRate))) : '');
  };

  const useAutoVat = () => {
    setVatManual(false);
    setVatInput(grossNum > 0 ? String(round2((grossNum * vatRate) / (100 + vatRate))) : '');
  };

  const pickReceipt = async (source: 'camera' | 'library') => {
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast.error('Camera permission needed', 'Allow camera access to photograph receipts.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          toast.error('Photos permission needed', 'Allow photo access to attach a receipt image.');
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
        toast.error('Receipt too large', 'Receipt must be 10 MB or smaller.');
        return;
      }
      setReceipt({
        uri: asset.uri,
        fileName: asset.fileName ?? `receipt-${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileSize: asset.fileSize,
      });
    } catch (err) {
      toast.error('Unable to attach receipt', err instanceof Error ? err.message : undefined);
    }
  };

  const submit = async () => {
    if (submitting) return;
    setErrors({});
    const parsed = claimSchema.safeParse({
      title,
      merchant_name: merchant,
      project_id: projectId,
      expense_account_id: expenseAccountId,
      expense_date: expenseDate,
      currency,
      exchange_rate: rateNum,
      gross_amount: Number(grossInput),
      vat_amount: vatInput.trim() === '' ? 0 : Number(vatInput),
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as keyof Errors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      toast.error('Check the highlighted fields', parsed.error.issues[0]?.message);
      return;
    }
    if (!activeEntityId || !auth) return;
    setSubmitting(true);
    try {
      await api.submitClaim(
        activeEntityId,
        auth.profile.id,
        {
          title: parsed.data.title,
          merchant_name: parsed.data.merchant_name,
          project_id: parsed.data.project_id || null,
          expense_account_id: parsed.data.expense_account_id,
          expense_date: parsed.data.expense_date,
          currency: parsed.data.currency,
          exchange_rate: round6(parsed.data.exchange_rate),
          gross_amount: round2(parsed.data.gross_amount),
          vat_amount: round2(parsed.data.vat_amount),
        },
        receipt ? { uri: receipt.uri, fileName: receipt.fileName, mimeType: receipt.mimeType } : null,
      );
      toast.success('Expense claim submitted', 'Your manager has been notified for review.');
      invalidate();
      navigation.goBack();
    } catch (err) {
      toast.error('Unable to submit claim', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const currencyOptions = CURRENCIES.map((c) => ({ label: `${c.code} — ${c.label}`, value: c.code }));
  const accountOptions = expenseAccounts.map((a) => ({ label: `${a.code} · ${a.name}`, value: a.id, hint: a.system_tag ? a.system_tag.replace(/_/g, ' ').toLowerCase() : undefined }));
  const projectOptions = projects.map((p) => ({ label: p.name, value: p.id, hint: p.client_name }));

  return (
    <Screen>
      <AppBar title="New expense claim" subtitle="Expense claims" onBack={() => navigation.goBack()} />

      <View style={styles.tip}>
        <Feather name="info" size={14} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primaryDark }}>
          Submit a reimbursement in {baseCurrency}. VAT at {vatRate}% is calculated on the VAT-inclusive receipt total and can
          be adjusted.
        </Text>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Text style={styles.cardTitle}>What was it for?</Text>
        <Field label="Expense title" required error={errors.title}>
          <Input
            placeholder="e.g. Taxi to Dubai Mall activation"
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              clearError('title');
            }}
            invalid={Boolean(errors.title)}
          />
        </Field>
        <Field label="Merchant / vendor">
          <Input placeholder="e.g. Careem" value={merchant} onChangeText={setMerchant} />
        </Field>
        <DateField label="Expense date" required value={expenseDate} onChange={(v) => { setExpenseDate(v); clearError('expense_date'); }} error={errors.expense_date} />
      </Card>

      <Card style={{ gap: spacing.md, marginTop: spacing.md }}>
        <Text style={styles.cardTitle}>Classification</Text>
        <PickerField
          label="Project / campaign"
          value={projectId}
          onChange={(v) => {
            setProjectId(v);
            clearError('project_id');
          }}
          options={projectOptions}
          placeholder="Optional — link to a project"
          allowClear
          clearLabel="No project (general overhead)"
          error={errors.project_id}
          sheetTitle="Link to project"
        />
        <PickerField
          label="Expense account"
          required
          value={expenseAccountId}
          onChange={(v) => {
            setExpenseAccountId(v);
            clearError('expense_account_id');
          }}
          options={accountOptions}
          placeholder={accountsQuery.isLoading ? 'Loading accounts…' : 'Select an expense account'}
          error={errors.expense_account_id}
          sheetTitle="Expense account"
        />
      </Card>

      <Card style={{ gap: spacing.md, marginTop: spacing.md }}>
        <Text style={styles.cardTitle}>Amount & VAT</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <PickerField label="Currency" value={currency} onChange={changeCurrency} options={currencyOptions} sheetTitle="Currency" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Rate → ${baseCurrency}`} error={errors.exchange_rate}>
              <Input
                value={rateInput}
                onChangeText={(v) => {
                  setRateInput(v);
                  clearError('exchange_rate');
                }}
                keyboardType="decimal-pad"
                editable={currency !== baseCurrency}
                invalid={Boolean(errors.exchange_rate)}
                style={currency === baseCurrency ? { color: colors.muted } : undefined}
              />
            </Field>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label={`Gross amount (${currency})`} required error={errors.gross_amount}>
              <Input
                placeholder="0.00"
                value={grossInput}
                onChangeText={changeGross}
                keyboardType="decimal-pad"
                invalid={Boolean(errors.gross_amount)}
                style={{ fontSize: 16, fontWeight: '700' }}
              />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`VAT amount (${currency})`} error={errors.vat_amount}>
              <Input
                placeholder="0.00"
                value={vatInput}
                onChangeText={(v) => {
                  setVatManual(true);
                  setVatInput(v);
                  clearError('vat_amount');
                }}
                keyboardType="decimal-pad"
                invalid={Boolean(errors.vat_amount)}
              />
            </Field>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={text.small}>
            {vatManual ? 'VAT entered manually' : `VAT auto-calculated at ${vatRate}% (on VAT-inclusive amount)`}
          </Text>
          {vatManual ? (
            <Pressable onPress={useAutoVat} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Feather name="refresh-cw" size={11} color={colors.primary} />
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.primary }}>Auto {vatRate}%</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.summaryBox}>
          <SummaryCell label="Net expense" value={formatMoney(netNum, currency)} />
          <SummaryCell label={`VAT @ ${vatRate}%`} value={formatMoney(vatNum, currency)} />
          <SummaryCell
            label={`Base (${baseCurrency})`}
            value={formatMoney(netBase, baseCurrency)}
            hint={currency !== baseCurrency && rateNum > 0 ? `1 ${currency} = ${formatRate(rateNum)} ${baseCurrency}` : undefined}
            highlight
          />
        </View>
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={styles.cardTitle}>Receipt</Text>
          <Text style={text.small}>JPG / PNG · max 10 MB</Text>
        </View>
        {receipt ? (
          <View>
            <Image source={{ uri: receipt.uri }} style={styles.receiptImg} resizeMode="cover" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <View style={styles.receiptMeta}>
                <Feather name="paperclip" size={12} color={colors.primary} />
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 11.5, fontWeight: '600', color: colors.inkSoft }}>
                  {receipt.fileName || 'Receipt image'}
                </Text>
              </View>
              <Pressable onPress={() => setReceipt(null)} style={styles.removeBtn} hitSlop={6}>
                <Feather name="trash-2" size={14} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.uploadBox}>
            <View style={styles.uploadIcon}>
              <Feather name="camera" size={20} color={colors.primary} />
            </View>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 8 }}>Attach receipt evidence</Text>
            <Text style={[text.small, { textAlign: 'center', marginTop: 3 }]}>
              A clear photo showing merchant, date and total speeds up approval.
            </Text>
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <Button title="Camera" icon="camera" variant="outline" size="sm" onPress={() => void pickReceipt('camera')} style={{ flex: 1 }} />
          <Button title="Photo library" icon="image" variant="outline" size="sm" onPress={() => void pickReceipt('library')} style={{ flex: 1 }} />
        </View>
      </Card>

      <Button
        title="Submit expense claim"
        icon="send"
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void submit()}
        style={{ marginTop: spacing.lg }}
      />
      <Text style={[text.small, { textAlign: 'center', marginTop: 10 }]}>
        Approval auto-posts Dr Expense + Dr Input VAT / Cr Staff Payable to the ledger.
      </Text>
    </Screen>
  );
}

function SummaryCell({ label, value, hint, highlight }: { label: string; value: string; hint?: string; highlight?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Text style={{ fontSize: 9.5, fontWeight: '700', color: highlight ? colors.primary : colors.muted, letterSpacing: 0.6, textTransform: 'uppercase' }}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ marginTop: 3, fontSize: 13.5, fontWeight: '700', color: highlight ? colors.primaryDark : colors.ink }}
      >
        {value}
      </Text>
      {hint ? <Text style={{ marginTop: 2, fontSize: 9.5, color: colors.muted }} numberOfLines={1}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    gap: 9,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    marginBottom: spacing.md,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  summaryBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  receiptImg: { width: '100%', height: 180, borderRadius: radius.lg, backgroundColor: colors.slateSoft },
  receiptMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  removeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBox: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: 18,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    backgroundColor: tones.teal.bg,
  },
  uploadIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
