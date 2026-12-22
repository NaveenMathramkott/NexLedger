'use client';

import { useState } from 'react';
import { useForm, Controller, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { CURRENCIES, entitySchema, type EntityFormInput } from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export function CreateEntityDialog({ trigger }: { trigger?: React.ReactNode }) {
  const { refreshAuth, setActiveEntityId, auth } = useApp();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<EntityFormInput>({
    resolver: zodResolver(entitySchema) as unknown as Resolver<EntityFormInput>,
    defaultValues: { name: '', legal_name: '', base_currency: 'AED', trn_number: '', country_code: 'AE' },
  });

  const onSubmit = async (values: EntityFormInput) => {
    setSubmitting(true);
    try {
      const newId = await api.createEntity({
        name: values.name,
        legal_name: values.legal_name,
        base_currency: values.base_currency,
        trn_number: values.trn_number || undefined,
        country_code: values.country_code || 'AE',
      });
      await refreshAuth();
      setActiveEntityId(newId);
      toast.success('Entity created', {
        description: 'A standard UAE chart of accounts was seeded automatically.',
      });
      reset();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create entity');
    } finally {
      setSubmitting(false);
    }
  };

  void auth;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> New Entity
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-primary" /> Create a new entity
          </DialogTitle>
          <DialogDescription>
            You become the owner and a standard UAE chart of accounts (11 accounts, VAT-ready) is seeded via{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">create_entity_with_default_coa()</code>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="entity-name">Entity name *</Label>
            <Input id="entity-name" placeholder="e.g. Pulse Event Activations" {...register('name')} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="entity-legal">Legal name</Label>
            <Input id="entity-legal" placeholder="e.g. Pulse Event Activations LLC" {...register('legal_name')} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Base currency *</Label>
              <Controller
                control={control}
                name="base_currency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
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
                )}
              />
              {errors.base_currency && <p className="text-xs text-destructive">{errors.base_currency.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="entity-trn">UAE TRN (15 digits)</Label>
              <Input id="entity-trn" inputMode="numeric" placeholder="100234567800003" {...register('trn_number')} />
              {errors.trn_number && <p className="text-xs text-destructive">{errors.trn_number.message}</p>}
            </div>
          </div>

          <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Standard accounts include Bank, AR, Input VAT, Staff Payable, AP, Output VAT, Equity, Revenue, Wages,
            Travel and Supplies. You can add more accounts after creation.
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Create entity
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
