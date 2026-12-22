'use client';

import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Briefcase, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { projectSchema, type ProjectFormInput } from '@nexledger/shared';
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
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const optionalNumber = { setValueAs: (v: unknown) => (v === '' || v === null || v === undefined ? undefined : Number(v)) };

export function ProjectFormDialog({ trigger }: { trigger?: React.ReactNode }) {
  const { activeEntityId, activeEntity } = useApp();
  const invalidate = useInvalidateAll();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormInput>({
    resolver: zodResolver(projectSchema) as unknown as Resolver<ProjectFormInput>,
    defaultValues: { name: '', client_name: '', location_name: '', latitude: undefined, longitude: undefined, budget_amount: 0 },
  });

  useEffect(() => {
    if (open) {
      reset({ name: '', client_name: '', location_name: '', latitude: undefined, longitude: undefined, budget_amount: 0 });
    }
  }, [open, reset]);

  const onSubmit = async (values: ProjectFormInput) => {
    if (!activeEntityId) return;
    setSubmitting(true);
    try {
      await api.createProject(activeEntityId, {
        name: values.name,
        client_name: values.client_name,
        location_name: values.location_name || undefined,
        latitude: typeof values.latitude === 'number' && Number.isFinite(values.latitude) ? values.latitude : null,
        longitude: typeof values.longitude === 'number' && Number.isFinite(values.longitude) ? values.longitude : null,
        budget_amount: values.budget_amount,
        is_active: true,
      });
      toast.success('Project created', { description: `${values.name} · ${values.client_name}` });
      void invalidate();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create project');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && setOpen(o)}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> New project
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="size-4 text-primary" /> Create a project / campaign
          </DialogTitle>
          <DialogDescription>
            Projects group field shifts and expense claims for {activeEntity?.name ?? 'this entity'}, so you can track
            spend against budget.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="proj-name">Project name *</Label>
            <Input id="proj-name" placeholder="e.g. Dubai Mall Ramadan Activation" {...register('name')} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="proj-client">Client *</Label>
              <Input id="proj-client" placeholder="e.g. Emaar Malls" {...register('client_name')} />
              {errors.client_name && <p className="text-xs text-destructive">{errors.client_name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-budget">Budget ({activeEntity?.base_currency ?? 'AED'}) *</Label>
              <Input
                id="proj-budget"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                {...register('budget_amount', { valueAsNumber: true })}
              />
              {errors.budget_amount && <p className="text-xs text-destructive">{errors.budget_amount.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="proj-location">Location</Label>
            <Input id="proj-location" placeholder="e.g. Dubai Mall, Ground Floor Atrium" {...register('location_name')} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="proj-lat">GPS latitude (optional)</Label>
              <Input id="proj-lat" type="number" step="0.000001" placeholder="25.197197" {...register('latitude', { setValueAs: optionalNumber.setValueAs })} />
              {errors.latitude && <p className="text-xs text-destructive">{errors.latitude.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-lng">GPS longitude (optional)</Label>
              <Input id="proj-lng" type="number" step="0.000001" placeholder="55.274376" {...register('longitude', { setValueAs: optionalNumber.setValueAs })} />
              {errors.longitude && <p className="text-xs text-destructive">{errors.longitude.message}</p>}
            </div>
          </div>

          <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            The GPS coordinates let field staff clock in from the activation site — the mobile app compares their
            location to this geofence.
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Create project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
