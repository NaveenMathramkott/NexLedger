'use client';

import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPE_ORDER,
  accountSchema,
  type AccountFormInput,
  type AccountType,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useInvalidateAll } from '@/lib/queries';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function AccountFormDialog({ trigger }: { trigger?: React.ReactNode }) {
  const { activeEntityId } = useApp();
  const invalidate = useInvalidateAll();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<AccountFormInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: { code: '', name: '', type: 'expense' },
  });

  useEffect(() => {
    if (open) reset({ code: '', name: '', type: 'expense' });
  }, [open, reset]);

  const onSubmit = async (values: AccountFormInput) => {
    if (!activeEntityId) return;
    setSubmitting(true);
    try {
      await api.createAccount(activeEntityId, {
        code: values.code,
        name: values.name,
        type: values.type as AccountType,
      });
      toast.success('Account created', { description: `${values.code} · ${values.name}` });
      void invalidate();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && setOpen(o)}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> New account
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a ledger account</DialogTitle>
          <DialogDescription>
            Accounts are scoped to the active entity. Use a code outside the standard chart (e.g. 5040) so reports stay
            tidy.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="acct-code">Code *</Label>
              <Input id="acct-code" placeholder="5040" {...register('code')} />
              {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acct-name">Account name *</Label>
              <Input id="acct-name" placeholder="e.g. Marketing & Advertising" {...register('name')} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Account type *</Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPE_ORDER.map((t) => (
                      <SelectItem key={t} value={t}>
                        {ACCOUNT_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.type && <p className="text-xs text-destructive">{errors.type.message}</p>}
          </div>

          <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            The account type determines how balances roll up: Assets, Liabilities and Equity appear on the Balance Sheet;
            Revenue and Expenses appear on the P&amp;L.
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Create account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
