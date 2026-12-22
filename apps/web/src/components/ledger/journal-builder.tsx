'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Landmark,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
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
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useAccounts, useInvalidateAll } from '@/lib/queries';
import { cn, todayInput } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { NoAccess } from '@/components/no-access';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { can } from '@nexledger/shared';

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
      { tag: 'INPUT_VAT', description: 'Input VAT recoverable @ 5%', debit: 100 },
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

export function JournalBuilder() {
  const router = useRouter();
  const { activeEntity, activeEntityId, activeRole, auth } = useApp();
  const { data: accounts = [], isLoading: accountsLoading } = useAccounts();
  const invalidate = useInvalidateAll();

  const baseCurrency = activeEntity?.base_currency ?? 'AED';

  const [entryDate, setEntryDate] = useState(todayInput());
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [rateInput, setRateInput] = useState('1');
  const [lines, setLines] = useState<DraftLine[]>([blankLine(), blankLine()]);
  const [submitting, setSubmitting] = useState(false);

  // When the active entity changes, default the transaction currency to its base currency.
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
  const canSubmit = check.balanced && description.trim().length >= 3 && entryDate && !submitting;

  if (!can(activeRole, 'manage_ledger')) {
    return <NoAccess role={activeRole} resource="journal entry creation" />;
  }

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const addLine = () => setLines((prev) => [...prev, blankLine()]);

  const removeLine = (key: string) => {
    setLines((prev) => (prev.length <= 2 ? prev : prev.filter((l) => l.key !== key)));
  };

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
    if (currency !== baseCurrency && tpl.id !== 'capital') {
      // Templates are denominated in the entity base currency.
      setCurrency(baseCurrency);
    }
    toast.message('Template applied', {
      description: 'Review the accounts and amounts, then post the entry.',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEntityId || !auth) return;
    if (!check.balanced) {
      toast.error('Journal entry is not balanced', { description: check.error });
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
      toast.success('Journal entry posted', { description: `${entry.entry_number} · ${formatMoney(check.totalDebitBase, baseCurrency)}` });
      void invalidate();
      router.push('/ledger');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to post journal entry');
    } finally {
      setSubmitting(false);
    }
  };

  const accountLabel = (a: Account) => `${a.code} · ${a.name}`;
  const activeAccounts = accounts.filter((a) => a.is_active);

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Journal Entry"
        description={`Post a balanced double-entry journal to ${activeEntity?.name ?? 'this entity'}. Amounts are entered in the transaction currency and converted to ${baseCurrency} at the exchange rate you provide.`}
        actions={
          <Button asChild variant="outline">
            <Link href="/ledger">
              <ArrowLeft /> Back to ledger
            </Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* Templates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-amber-500" /> Quick templates
              </CardTitle>
              <CardDescription>Prefill the common UAE scenarios. Every amount remains editable.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="group cursor-pointer rounded-xl border border-border bg-card p-3.5 text-left transition-all hover:border-teal-300 hover:bg-accent/40 hover:shadow-sm"
                >
                  <p className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                    <Wand2 className="size-3.5 text-teal-600" /> {tpl.label}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{tpl.hint}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Header fields */}
          <Card>
            <CardHeader>
              <CardTitle>Entry details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="je-date">Entry date *</Label>
                <Input id="je-date" type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.code} — {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="je-rate">Rate → {baseCurrency}</Label>
                  <Input
                    id="je-rate"
                    type="number"
                    step="0.000001"
                    min="0.000001"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    disabled={currency === baseCurrency}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="je-description">Description / narration *</Label>
                <Textarea
                  id="je-description"
                  rows={2}
                  placeholder="e.g. Client retainer invoice — Emaar Activation Q1"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                {description.length > 0 && description.trim().length < 3 && (
                  <p className="text-xs text-destructive">Description must be at least 3 characters.</p>
                )}
              </div>
              {currency !== baseCurrency && (
                <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-[11px] leading-relaxed text-sky-800 sm:col-span-2">
                  <Coins className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    1 {currency} = {formatRate(safeRate)} {baseCurrency}. Base amounts are calculated per line as{' '}
                    <code className="rounded bg-white/60 px-1">round(amount × {formatRate(safeRate)}, 2)</code> and
                    stored alongside the original currency amounts.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lines */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Journal lines</CardTitle>
                <CardDescription>Each line needs an account and either a debit or a credit — never both.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addLine}>
                <Plus /> Add line
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {accountsLoading ? (
                <p className="py-8 text-center text-xs text-muted-foreground">Loading chart of accounts…</p>
              ) : (
                lines.map((line, index) => {
                  const bothSet = num(line.debit) > 0 && num(line.credit) > 0;
                  const dr = round2(num(line.debit) * safeRate);
                  const cr = round2(num(line.credit) * safeRate);
                  return (
                    <div
                      key={line.key}
                      className={cn(
                        'rounded-xl border p-3.5 transition-colors',
                        bothSet ? 'border-destructive/40 bg-rose-50/40' : 'border-border bg-muted/20',
                      )}
                    >
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Line {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          disabled={lines.length <= 2}
                          className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                          aria-label={`Remove line ${index + 1}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-5">
                          <Label>Account</Label>
                          <Select
                            value={line.accountId}
                            onValueChange={(v) => updateLine(line.key, { accountId: v })}
                          >
                            <SelectTrigger className="bg-card">
                              <SelectValue placeholder="Select account" />
                            </SelectTrigger>
                            <SelectContent>
                              {activeAccounts.map((a) => (
                                <SelectItem key={a.id} value={a.id}>
                                  {accountLabel(a)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1 sm:col-span-7">
                          <Label>Line narration (optional)</Label>
                          <Input
                            className="bg-card"
                            placeholder="What is this line for?"
                            value={line.description}
                            onChange={(e) => updateLine(line.key, { description: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label>Debit ({currency})</Label>
                          <Input
                            className="num bg-card"
                            type="number"
                            step="0.01"
                            min="0"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={line.debit}
                            onChange={(e) => updateLine(line.key, { debit: e.target.value, credit: e.target.value ? '' : line.credit })}
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label>Credit ({currency})</Label>
                          <Input
                            className="num bg-card"
                            type="number"
                            step="0.01"
                            min="0"
                            inputMode="decimal"
                            placeholder="0.00"
                            value={line.credit}
                            onChange={(e) => updateLine(line.key, { credit: e.target.value, debit: e.target.value ? '' : line.debit })}
                          />
                        </div>
                        <div className="flex flex-col justify-end sm:col-span-4">
                          <div className="flex h-9 items-center justify-end rounded-lg bg-card px-3 text-[11px] text-muted-foreground ring-1 ring-border">
                            {currency === baseCurrency ? (
                              <span>Entered in base currency</span>
                            ) : dr > 0 ? (
                              <span className="num">Dr {formatMoney(dr, baseCurrency)}</span>
                            ) : cr > 0 ? (
                              <span className="num">Cr {formatMoney(cr, baseCurrency)}</span>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </div>
                      </div>
                      {bothSet && (
                        <p className="mt-2 text-[11px] text-destructive">
                          A line can only have a debit or a credit — clear one of the amounts.
                        </p>
                      )}
                    </div>
                  );
                })
              )}

              <button
                type="button"
                onClick={addLine}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-input py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-teal-400 hover:bg-accent/40 hover:text-teal-800"
              >
                <Plus className="size-3.5" /> Add another line
              </button>
            </CardContent>
          </Card>
        </div>

        {/* Summary sidebar */}
        <div className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Card
            className={cn(
              'overflow-hidden',
              check.balanced ? 'border-emerald-200' : populatedLines.length >= 2 ? 'border-amber-200' : undefined,
            )}
          >
            <CardHeader
              className={cn(
                'border-b',
                check.balanced
                  ? 'border-emerald-100 bg-emerald-50/70'
                  : populatedLines.length >= 2
                    ? 'border-amber-100 bg-amber-50/70'
                    : 'border-border bg-muted/40',
              )}
            >
              <CardTitle className="flex items-center gap-2">
                {check.balanced ? (
                  <>
                    <CheckCircle2 className="size-4 text-emerald-600" /> Balanced — ready to post
                  </>
                ) : (
                  <>
                    <AlertCircle className="size-4 text-amber-600" /> Balancing check
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {check.balanced
                  ? 'Total debits equal total credits in base currency.'
                  : check.error ?? 'Add at least two lines with an account and a debit or credit amount.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Total debits</span>
                  <span className="num font-semibold text-foreground">{formatMoney(check.totalDebit, currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Total credits</span>
                  <span className="num font-semibold text-foreground">{formatMoney(check.totalCredit, currency)}</span>
                </div>
                {currency !== baseCurrency && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Debits in {baseCurrency}</span>
                      <span className="num font-semibold text-foreground">{formatMoney(check.totalDebitBase, baseCurrency)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Credits in {baseCurrency}</span>
                      <span className="num font-semibold text-foreground">{formatMoney(check.totalCreditBase, baseCurrency)}</span>
                    </div>
                  </>
                )}
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Difference</span>
                  <span
                    className={cn(
                      'num font-semibold',
                      check.balanced ? 'text-emerald-600' : 'text-amber-700',
                    )}
                  >
                    {formatMoney(round2(Math.abs(check.totalDebitBase - check.totalCreditBase)), baseCurrency)}
                  </span>
                </div>
              </div>

              {!check.balanced && check.totalDebitBase > 0 && check.totalCreditBase > 0 && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 ring-1 ring-amber-600/10">
                  Debits and credits must match exactly in {baseCurrency}. If you are entering a foreign-currency
                  entry, check the exchange rate — each line is converted and rounded to 2 decimals.
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={!canSubmit}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                Post journal entry
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/ledger">Cancel</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Landmark className="size-4 text-primary" /> Posting rules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[11px] leading-relaxed text-muted-foreground">
              <p>• The database function <code className="rounded bg-muted px-1">post_journal_entry()</code> re-validates the balance and rejects unbalanced entries.</p>
              <p>• Entries are posted immediately with status <Badge variant="success">Posted</Badge> and appear in the Trial Balance, P&amp;L, Balance Sheet and VAT views.</p>
              <p>• Only Owners and Finance Admins can post manual journals.</p>
              <p>• Every posting writes an immutable audit-log record with your user ID.</p>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
