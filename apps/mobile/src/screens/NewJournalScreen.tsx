import { Feather } from '@expo/vector-icons';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  can,
  CURRENCIES,
  formatMoney,
  formatRate,
  indicativeRate,
  round2,
  round6,
  validateJournalLines,
  type Account,
  type AccountType,
  type JournalLineInput,
} from '@nexledger/shared';
import { DateField, PickerField } from '../components/fields';
import {
  AppBar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  NoAccess,
  Screen,
  SectionTitle,
  text,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { todayInput } from '../lib/format';
import { useAccounts, useInvalidateAll } from '../lib/queries';
import { colors, radius, spacing } from '../theme';

interface DraftLine {
  key: string;
  accountId: string;
  description: string;
  debit: string;
  credit: string;
}

interface TemplateLine {
  tag?: string;
  type?: AccountType;
  description: string;
  debit?: number;
  credit?: number;
}

interface JournalTemplate {
  id: string;
  label: string;
  hint: string;
  description: string;
  lines: TemplateLine[];
}

const TEMPLATES: JournalTemplate[] = [
  {
    id: 'invoice',
    label: 'Client invoice with 5% VAT',
    hint: 'Dr Accounts Receivable / Cr Revenue + Cr Output VAT (gross AED 10,500)',
    description: 'Client retainer invoice — [client name]',
    lines: [
      { tag: 'AR', description: 'Invoice total receivable (incl. 5% VAT)', debit: 10500 },
      { tag: 'REVENUE', description: 'Consulting & activation revenue (net)', credit: 10000 },
      { tag: 'OUTPUT_VAT', description: 'Output VAT payable @ 5%', credit: 500 },
    ],
  },
  {
    id: 'supplies',
    label: 'Project supplies purchase with VAT',
    hint: 'Dr Supplies + Dr Input VAT / Cr Accounts Payable (gross AED 2,100)',
    description: 'Activation materials & booth supplies — [supplier]',
    lines: [
      { tag: 'SUPPLIES_EXPENSE', description: 'Activation materials (net)', debit: 2000 },
      { tag: 'INPUT_VAT', description: 'Input VAT recoverable @ 5%', credit: 0, debit: 100 },
      { tag: 'AP', description: 'Payable to supplier (gross)', credit: 2100 },
    ],
  },
  {
    id: 'wages',
    label: 'Pay field staff wages',
    hint: 'Dr Wages / Cr Bank (AED 8,000)',
    description: 'Field promoter wages — [campaign / week]',
    lines: [
      { tag: 'WAGES_EXPENSE', description: 'Field staff wages & promoter fees', debit: 8000 },
      { tag: 'CASH', description: 'Paid from main operating bank account', credit: 8000 },
    ],
  },
  {
    id: 'capital',
    label: 'Owner capital injection',
    hint: 'Dr Bank / Cr Owner Equity (AED 50,000)',
    description: 'Owner capital contribution',
    lines: [
      { tag: 'CASH', description: 'Capital received into bank account', debit: 50000 },
      { tag: 'EQUITY', description: 'Owner equity contribution', credit: 50000 },
    ],
  },
];

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

function blankLine(): DraftLine {
  return { key: makeKey(), accountId: '', description: '', debit: '', credit: '' };
}

function num(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function resolveAccount(accounts: Account[], spec: TemplateLine): Account | undefined {
  if (spec.tag) {
    const byTag = accounts.find((a) => a.system_tag === spec.tag && a.is_active);
    if (byTag) return byTag;
  }
  if (spec.type) {
    return accounts.find((a) => a.type === spec.type && a.is_active);
  }
  return undefined;
}

export function NewJournalScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const { activeEntity, activeEntityId, activeRole, auth } = useApp();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const accountsQuery = useAccounts(can(activeRole, 'manage_ledger'));
  const accounts = accountsQuery.data ?? [];
  const baseCurrency = activeEntity?.base_currency ?? 'AED';

  const [entryDate, setEntryDate] = useState(todayInput());
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [rateInput, setRateInput] = useState('1');
  const [lines, setLines] = useState<DraftLine[]>([blankLine(), blankLine()]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCurrency(baseCurrency);
    setRateInput('1');
  }, [baseCurrency, activeEntityId]);

  useEffect(() => {
    if (currency === baseCurrency) setRateInput('1');
    else setRateInput(String(indicativeRate(currency, baseCurrency)));
  }, [currency, baseCurrency]);

  const rate = Number(rateInput);
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 1;

  const parsedLines: JournalLineInput[] = useMemo(
    () =>
      lines
        .filter((l) => l.accountId || num(l.debit) > 0 || num(l.credit) > 0 || l.description.trim())
        .map((l) => ({
          account_id: l.accountId,
          description: l.description.trim() || undefined,
          debit_amount: round2(num(l.debit)),
          credit_amount: round2(num(l.credit)),
        })),
    [lines],
  );

  const check = useMemo(() => validateJournalLines(parsedLines, safeRate), [parsedLines, safeRate]);
  const populatedLines = lines.filter((l) => l.accountId || num(l.debit) > 0 || num(l.credit) > 0);
  const canSubmit = check.balanced && description.trim().length >= 3 && Boolean(entryDate) && !submitting;

  if (!can(activeRole, 'manage_ledger')) {
    return (
      <Screen>
        <AppBar title="New journal entry" onBack={() => navigation.goBack()} />
        <NoAccess role={activeRole} resource="journal entry creation" />
      </Screen>
    );
  }

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const addLine = () => setLines((prev) => [...prev, blankLine()]);
  const removeLine = (key: string) => setLines((prev) => (prev.length <= 2 ? prev : prev.filter((l) => l.key !== key)));

  const applyTemplate = (tpl: JournalTemplate) => {
    const tplLines: DraftLine[] = tpl.lines.map((spec) => {
      const acct = resolveAccount(accounts, spec);
      return {
        key: makeKey(),
        accountId: acct?.id ?? '',
        description: spec.description,
        debit: spec.debit ? String(spec.debit) : '',
        credit: spec.credit ? String(spec.credit) : '',
      };
    });
    setDescription(tpl.description);
    setLines(tplLines);
    if (currency !== baseCurrency && tpl.id !== 'capital') setCurrency(baseCurrency);
    toast.info('Template applied', 'Review the accounts and amounts, then post the entry.');
  };

  const submit = async () => {
    if (!activeEntityId || !auth) return;
    if (!check.balanced) {
      toast.error('Journal entry is not balanced', check.error);
      return;
    }
    setSubmitting(true);
    try {
      const entry = await api.postJournal(activeEntityId, {
        entry_date: entryDate,
        description: description.trim(),
        currency,
        exchange_rate: round6(safeRate),
        lines: parsedLines,
        reference_type: 'MANUAL',
      });
      toast.success('Journal entry posted', `${entry.entry_number} · ${formatMoney(check.totalDebitBase, baseCurrency)}`);
      invalidate();
      navigation.goBack();
    } catch (err) {
      toast.error('Unable to post journal entry', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const activeAccounts = accounts.filter((a) => a.is_active);
  const accountOptions = activeAccounts.map((a) => ({
    label: `${a.code} · ${a.name}`,
    value: a.id,
    hint: a.type,
  }));
  const currencyOptions = CURRENCIES.map((c) => ({ label: `${c.code} — ${c.label}`, value: c.code }));

  return (
    <Screen>
      <AppBar title="New journal entry" subtitle="General Ledger" onBack={() => navigation.goBack()} />

      <View style={styles.tip}>
        <Feather name="info" size={14} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.primaryDark }}>
          Post a balanced double-entry journal to {activeEntity?.name ?? 'this entity'}. Amounts are in the transaction
          currency and converted to {baseCurrency} at the exchange rate you provide.
        </Text>
      </View>

      {/* Templates */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle title="Quick templates" subtitle="Prefill common UAE scenarios — every amount stays editable" icon="zap" />
        <View style={{ gap: 8 }}>
          {TEMPLATES.map((tpl) => (
            <Pressable
              key={tpl.id}
              onPress={() => applyTemplate(tpl)}
              style={({ pressed }) => [styles.templateBtn, pressed && { borderColor: '#99f6e4', backgroundColor: colors.primarySoft }]}
            >
              <View style={styles.templateIcon}>
                <Feather name="zap" size={14} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{tpl.label}</Text>
                <Text style={[text.small, { marginTop: 2, fontSize: 11 }]}>{tpl.hint}</Text>
              </View>
              <Feather name="plus" size={15} color={colors.primary} />
            </Pressable>
          ))}
        </View>
      </Card>

      {/* Entry details */}
      <Card style={{ gap: spacing.md, marginBottom: spacing.md }}>
        <SectionTitle title="Entry details" icon="edit-3" />
        <DateField label="Entry date" required value={entryDate} onChange={setEntryDate} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.3 }}>
            <PickerField
              label="Currency"
              value={currency}
              onChange={setCurrency}
              options={currencyOptions}
              sheetTitle="Transaction currency"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={`Rate → ${baseCurrency}`}>
              <Input
                value={rateInput}
                onChangeText={setRateInput}
                keyboardType="decimal-pad"
                editable={currency !== baseCurrency}
                style={currency === baseCurrency ? { color: colors.muted } : undefined}
              />
            </Field>
          </View>
        </View>
        <Field
          label="Description / narration"
          required
          error={description.length > 0 && description.trim().length < 3 ? 'Description must be at least 3 characters.' : null}
        >
          <Input
            placeholder="e.g. Client retainer invoice — Emaar Activation Q1"
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </Field>
        {currency !== baseCurrency ? (
          <View style={styles.fxNote}>
            <Feather name="refresh-cw" size={13} color={colors.infoText} />
            <Text style={{ flex: 1, fontSize: 11.5, lineHeight: 17, color: colors.infoText }}>
              1 {currency} = {formatRate(safeRate)} {baseCurrency}. Base amounts are computed per line as round(amount ×{' '}
              {formatRate(safeRate)}, 2) and stored next to the original currency amounts.
            </Text>
          </View>
        ) : null}
      </Card>

      {/* Lines */}
      <Card style={{ marginBottom: spacing.md }}>
        <SectionTitle
          title="Journal lines"
          subtitle="Each line needs an account and either a debit or a credit — never both."
          icon="list"
          right={
            <Button title="Add line" icon="plus" variant="outline" size="sm" onPress={addLine} />
          }
        />
        {accountsQuery.isLoading ? (
          <Text style={[text.small, { textAlign: 'center', paddingVertical: 22 }]}>Loading chart of accounts…</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {lines.map((line, index) => {
              const bothSet = num(line.debit) > 0 && num(line.credit) > 0;
              const dr = round2(num(line.debit) * safeRate);
              const cr = round2(num(line.credit) * safeRate);
              const acct = accounts.find((a) => a.id === line.accountId);
              return (
                <View
                  key={line.key}
                  style={[styles.lineCard, bothSet && { borderColor: colors.dangerBorder, backgroundColor: '#fff8f8' }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={[text.overline, { fontSize: 10 }]}>Line {index + 1}</Text>
                    <Pressable
                      onPress={() => removeLine(line.key)}
                      disabled={lines.length <= 2}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.removeBtn,
                        { opacity: lines.length <= 2 ? 0.3 : pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Feather name="trash-2" size={14} color={colors.danger} />
                    </Pressable>
                  </View>

                  <PickerField
                    value={line.accountId}
                    onChange={(v) => updateLine(line.key, { accountId: v })}
                    options={accountOptions}
                    placeholder="Select account"
                    sheetTitle={`Line ${index + 1} account`}
                  />

                  <View style={{ marginTop: 10 }}>
                    <Field label="Line narration (optional)">
                      <Input
                        placeholder="What is this line for?"
                        value={line.description}
                        onChangeText={(v) => updateLine(line.key, { description: v })}
                      />
                    </Field>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 9, marginTop: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Field label={`Debit (${currency})`}>
                        <Input
                          value={line.debit}
                          onChangeText={(v) => updateLine(line.key, { debit: v, credit: v ? '' : line.credit })}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                        />
                      </Field>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label={`Credit (${currency})`}>
                        <Input
                          value={line.credit}
                          onChangeText={(v) => updateLine(line.key, { credit: v, debit: v ? '' : line.debit })}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                        />
                      </Field>
                    </View>
                  </View>

                  <View style={{ marginTop: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={[text.small, { flex: 1 }]} numberOfLines={1}>
                      {acct ? `${acct.code} · ${acct.name}` : 'Pick an account above'}
                    </Text>
                    {currency === baseCurrency ? (
                      <Badge label="Base currency" tone="slate" size="sm" />
                    ) : dr > 0 ? (
                      <Badge label={`Dr ${formatMoney(dr, baseCurrency)}`} tone="teal" size="sm" />
                    ) : cr > 0 ? (
                      <Badge label={`Cr ${formatMoney(cr, baseCurrency)}`} tone="amber" size="sm" />
                    ) : null}
                  </View>

                  {bothSet ? (
                    <Text style={{ marginTop: 7, fontSize: 11.5, color: colors.dangerText, fontWeight: '500' }}>
                      A line can only have a debit or a credit — clear one of the amounts.
                    </Text>
                  ) : null}
                </View>
              );
            })}
            <Pressable onPress={addLine} style={({ pressed }) => [styles.addAnother, pressed && { backgroundColor: colors.primarySoft }]}>
              <Feather name="plus" size={15} color={colors.primary} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.primary }}>Add another line</Text>
            </Pressable>
          </View>
        )}
      </Card>

      {/* Balance check */}
      <Card
        style={{
          borderColor: check.balanced ? colors.successBorder : populatedLines.length >= 2 ? colors.warningBorder : colors.border,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 6 }}>
          <View
            style={[
              styles.balanceIcon,
              { backgroundColor: check.balanced ? colors.successSoft : colors.warningSoft },
            ]}
          >
            <Feather
              name={check.balanced ? 'check-circle' : 'alert-circle'}
              size={17}
              color={check.balanced ? colors.success : colors.warning}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.ink }}>
              {check.balanced ? 'Balanced — ready to post' : 'Balancing check'}
            </Text>
            <Text style={[text.small, { marginTop: 2 }]}>
              {check.balanced
                ? 'Total debits equal total credits in base currency.'
                : check.error ?? 'Add at least two lines with an account and a debit or credit amount.'}
            </Text>
          </View>
        </View>

        <View style={{ gap: 8, marginTop: spacing.md }}>
          <SummaryRow label="Total debits" value={formatMoney(check.totalDebit, currency)} />
          <SummaryRow label="Total credits" value={formatMoney(check.totalCredit, currency)} />
          {currency !== baseCurrency ? (
            <>
              <View style={styles.divider} />
              <SummaryRow label={`Debits in ${baseCurrency}`} value={formatMoney(check.totalDebitBase, baseCurrency)} />
              <SummaryRow label={`Credits in ${baseCurrency}`} value={formatMoney(check.totalCreditBase, baseCurrency)} />
            </>
          ) : null}
          <View style={styles.divider} />
          <SummaryRow
            label="Difference"
            value={formatMoney(round2(Math.abs(check.totalDebitBase - check.totalCreditBase)), baseCurrency)}
            valueColor={check.balanced ? colors.successText : colors.warningText}
          />
        </View>

        {!check.balanced && check.totalDebitBase > 0 && check.totalCreditBase > 0 ? (
          <View style={styles.warnNote}>
            <Text style={{ fontSize: 11.5, lineHeight: 17, color: colors.warningText }}>
              Debits and credits must match exactly in {baseCurrency}. If you are entering a foreign-currency entry, check
              the exchange rate — each line is converted and rounded to 2 decimals.
            </Text>
          </View>
        ) : null}

        <Button
          title="Post journal entry"
          icon="save"
          size="lg"
          fullWidth
          loading={submitting}
          disabled={!canSubmit}
          onPress={() => void submit()}
          style={{ marginTop: spacing.lg }}
        />
        <Button title="Cancel" variant="outline" fullWidth onPress={() => navigation.goBack()} style={{ marginTop: 10 }} />
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <SectionTitle title="Posting rules" icon="shield" />
        <View style={{ gap: 8 }}>
          {[
            'post_journal_entry() re-validates the balance in Postgres and rejects unbalanced entries.',
            'Entries post immediately with status Posted and appear in the Trial Balance, P&L, Balance Sheet and VAT views.',
            'Only Owners and Finance Admins can post manual journals.',
            'Every posting writes an immutable audit-log record with your user ID.',
          ].map((rule) => (
            <View key={rule} style={{ flexDirection: 'row', gap: 8 }}>
              <View style={styles.bullet} />
              <Text style={[text.small, { flex: 1, lineHeight: 17 }]}>{rule}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}

function SummaryRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ fontSize: 12.5, color: colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '700', color: valueColor ?? colors.ink }}>{value}</Text>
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
  templateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  templateIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fxNote: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: colors.infoBorder,
  },
  lineCard: {
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAnother: {
    height: 46,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primarySoftBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  balanceIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: 1, backgroundColor: colors.borderSoft },
  warnNote: {
    marginTop: spacing.md,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.primaryBright,
    marginTop: 6,
  },
});
