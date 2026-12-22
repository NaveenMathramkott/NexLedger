'use client';

import { useEffect, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileUp, Loader2, Paperclip, ReceiptText, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  claimSchema,
  CURRENCIES,
  formatMoney,
  indicativeRate,
  round2,
  type ClaimFormInput,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useAccounts, useInvalidateAll, useProjects } from '@/lib/queries';
import { todayInput } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string;
}

export function ClaimFormDialog({ open, onOpenChange, defaultProjectId }: Props) {
  const { activeEntity, activeEntityId, auth } = useApp();
  const { data: accounts = [] } = useAccounts();
  const { data: projects = [] } = useProjects();
  const invalidate = useInvalidateAll();
  const [submitting, setSubmitting] = useState(false);
  const [vatManual, setVatManual] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');

  const baseCurrency = activeEntity?.base_currency ?? 'AED';
  const vatRate = activeEntity?.default_vat_rate ?? 5;
  const expenseAccounts = accounts.filter((a) => a.type === 'expense' && a.is_active);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClaimFormInput>({
    resolver: zodResolver(claimSchema) as unknown as Resolver<ClaimFormInput>,
    defaultValues: {
      title: '',
      merchant_name: '',
      project_id: '',
      expense_account_id: '',
      expense_date: todayInput(),
      currency: baseCurrency,
      exchange_rate: 1,
      gross_amount: undefined as unknown as number,
      vat_amount: 0,
    },
  });

  const currency = watch('currency');
  const gross = watch('gross_amount');
  const expenseAccountId = watch('expense_account_id');
  const rate = Number(watch('exchange_rate')) || 1;
  const grossNum = Number(gross) || 0;
  const vatNum = Number(watch('vat_amount')) || 0;
  const net = round2(Math.max(0, grossNum - vatNum));

  useEffect(() => {
    if (!open) return;
    setVatManual(false);
    setFile(null);
    setFileError('');
    reset({
      title: '',
      merchant_name: '',
      project_id: defaultProjectId ?? '',
      expense_account_id: '',
      expense_date: todayInput(),
      currency: baseCurrency,
      exchange_rate: 1,
      gross_amount: undefined as unknown as number,
      vat_amount: 0,
    });
  }, [open, baseCurrency, defaultProjectId, reset]);

  useEffect(() => {
    setValue('exchange_rate', indicativeRate(currency, baseCurrency));
  }, [currency, baseCurrency, setValue]);

  useEffect(() => {
    if (vatManual) return;
    const vat = grossNum > 0 ? round2((grossNum * vatRate) / (100 + vatRate)) : 0;
    setValue('vat_amount', vat);
  }, [grossNum, vatManual, vatRate, setValue]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFileError('');
    if (!f) {
      setFile(null);
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setFileError('Receipt must be 10 MB or smaller.');
      setFile(null);
      return;
    }
    setFile(f);
  };

  const onSubmit = async (values: ClaimFormInput) => {
    if (!activeEntityId || !auth) return;
    setSubmitting(true);
    try {
      await api.submitClaim(
        activeEntityId,
        auth.profile.id,
        {
          title: values.title,
          merchant_name: values.merchant_name,
          project_id: values.project_id || null,
          expense_account_id: values.expense_account_id,
          expense_date: values.expense_date,
          currency: values.currency,
          exchange_rate: values.exchange_rate,
          gross_amount: values.gross_amount,
          vat_amount: values.vat_amount,
        },
        file,
      );
      toast.success('Expense claim submitted', {
        description: 'Your manager has been notified for review.',
      });
      void invalidate();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit claim');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ReceiptText className="size-4.5 text-primary" /> New expense claim
          </DialogTitle>
          <DialogDescription>
            Submit a reimbursement in {baseCurrency}. UAE VAT at {vatRate}% is calculated on the VAT-inclusive amount and
            can be adjusted.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="claim-title">What was it for? *</Label>
            <Input id="claim-title" placeholder="e.g. Taxi to Dubai Mall activation" {...register('title')} />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="claim-merchant">Merchant / vendor</Label>
              <Input id="claim-merchant" placeholder="e.g. Careem" {...register('merchant_name')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-date">Expense date *</Label>
              <Input id="claim-date" type="date" {...register('expense_date')} />
              {errors.expense_date && <p className="text-xs text-destructive">{errors.expense_date.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Project / campaign</Label>
              <Controller
                control={control}
                name="project_id"
                render={({ field }) => (
                  <Select value={field.value ?? ''} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Optional — link to a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Expense account *</Label>
              <Controller
                control={control}
                name="expense_account_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select an expense account" />
                    </SelectTrigger>
                    <SelectContent>
                      {expenseAccounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.expense_account_id && (
                <p className="text-xs text-destructive">{errors.expense_account_id.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Controller
                control={control}
                name="currency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-rate">Rate → {baseCurrency}</Label>
              <Input
                id="claim-rate"
                type="number"
                step="0.000001"
                min="0.000001"
                {...register('exchange_rate', { valueAsNumber: true })}
              />
              {errors.exchange_rate && <p className="text-xs text-destructive">{errors.exchange_rate.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-gross">Gross amount *</Label>
              <Input
                id="claim-gross"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                placeholder="0.00"
                {...register('gross_amount', { valueAsNumber: true })}
              />
              {errors.gross_amount && <p className="text-xs text-destructive">{errors.gross_amount.message}</p>}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <Label htmlFor="claim-vat">VAT amount</Label>
                {vatManual && (
                  <button
                    type="button"
                    className="cursor-pointer text-[10px] font-medium text-primary hover:underline"
                    onClick={() => setVatManual(false)}
                  >
                    Auto {vatRate}%
                  </button>
                )}
              </div>
              <Input
                id="claim-vat"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                {...register('vat_amount', {
                  valueAsNumber: true,
                  onChange: () => setVatManual(true),
                })}
              />
              {errors.vat_amount && <p className="text-xs text-destructive">{errors.vat_amount.message}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/15 bg-accent/60 px-4 py-3 text-xs">
            <div>
              <p className="text-muted-foreground">Net expense</p>
              <p className="num text-sm font-semibold text-foreground">{formatMoney(net, currency)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Input VAT recoverable</p>
              <p className="num text-sm font-semibold text-foreground">{formatMoney(vatNum, currency)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Claims payable to you</p>
              <p className="num text-sm font-semibold text-foreground">{formatMoney(grossNum, currency)}</p>
            </div>
            {currency !== baseCurrency && (
              <div>
                <p className="text-muted-foreground">Base ({baseCurrency})</p>
                <p className="num text-sm font-semibold text-teal-800">{formatMoney(round2(grossNum * rate), baseCurrency)}</p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="claim-receipt">Receipt photo / PDF</Label>
            {file ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
                <Paperclip className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate font-medium text-foreground">{file.name}</span>
                <span className="text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Remove receipt"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="claim-receipt"
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-input bg-muted/20 px-4 py-5 text-center transition-colors hover:border-teal-400 hover:bg-accent/40"
              >
                <FileUp className="size-5 text-muted-foreground" />
                <span className="text-xs font-medium text-foreground">Click to attach a receipt</span>
                <span className="text-[11px] text-muted-foreground">
                  JPG, PNG or PDF up to 10 MB · stored privately under your entity folder
                </span>
              </label>
            )}
            <input
              id="claim-receipt"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/heic,application/pdf"
              className="sr-only"
              onChange={onFileChange}
            />
            {fileError && <p className="text-xs text-destructive">{fileError}</p>}
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Once approved, NexLedger automatically posts Dr Expense (net) + Dr Input VAT / Cr Staff Reimbursements Payable
            (gross) to the General Ledger.
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Submit for approval
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
