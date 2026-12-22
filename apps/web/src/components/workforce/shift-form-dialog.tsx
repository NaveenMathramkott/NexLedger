'use client';

import { useEffect, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarPlus, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ROLE_LABELS, shiftSchema, type ShiftFormInput } from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useInvalidateAll, useMembers, useProjects } from '@/lib/queries';
import { todayInput } from '@/lib/utils';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function ShiftFormDialog({ trigger, defaultProjectId }: { trigger?: React.ReactNode; defaultProjectId?: string }) {
  const { activeEntityId, activeEntity } = useApp();
  const { data: projects = [] } = useProjects();
  const { data: members = [] } = useMembers();
  const invalidate = useInvalidateAll();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeProjects = projects.filter((p) => p.is_active);
  const staffMembers = members.filter((m) => m.is_active);

  const defaults = (): ShiftFormInput => {
    const today = todayInput();
    return {
      project_id: defaultProjectId ?? '',
      staff_id: '',
      shift_date: today,
      start_time: `${today}T09:00`,
      end_time: `${today}T18:00`,
      field_notes: '',
    };
  };

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ShiftFormInput>({
    resolver: zodResolver(shiftSchema) as unknown as Resolver<ShiftFormInput>,
    defaultValues: defaults(),
  });

  useEffect(() => {
    if (open) {
      reset(defaults());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultProjectId, reset]);

  const shiftDate = watch('shift_date');
  const startTime = watch('start_time');

  // Keep the date portion of the datetime inputs in sync with the chosen shift date.
  useEffect(() => {
    if (!shiftDate) return;
    const currentStart = startTime ?? '';
    if (currentStart && !currentStart.startsWith(shiftDate)) {
      const timePart = currentStart.slice(11) || '09:00';
      setValue('start_time', `${shiftDate}T${timePart}`);
    }
  }, [shiftDate, startTime, setValue]);

  const onSubmit = async (values: ShiftFormInput) => {
    if (!activeEntityId) return;
    setSubmitting(true);
    try {
      await api.createShift(activeEntityId, {
        project_id: values.project_id,
        staff_id: values.staff_id,
        shift_date: values.shift_date,
        start_time: values.start_time,
        end_time: values.end_time,
        status: 'scheduled',
        field_notes: values.field_notes || undefined,
      });
      toast.success('Shift scheduled', { description: 'The staff member will see it on their workspace.' });
      void invalidate();
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to schedule shift');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && setOpen(o)}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> Schedule shift
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarPlus className="size-4.5 text-primary" /> Schedule a field shift
          </DialogTitle>
          <DialogDescription>
            Assign a team member to a project at {activeEntity?.name ?? 'this entity'}. They can clock in from the field
            workspace or mobile app.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Project *</Label>
              <Controller
                control={control}
                name="project_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a project" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeProjects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.project_id && <p className="text-xs text-destructive">{errors.project_id.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Staff member *</Label>
              <Controller
                control={control}
                name="staff_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a team member" />
                    </SelectTrigger>
                    <SelectContent>
                      {staffMembers.map((m) => (
                        <SelectItem key={m.user_id} value={m.user_id}>
                          {m.profile?.full_name ?? 'Member'} · {ROLE_LABELS[m.role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.staff_id && <p className="text-xs text-destructive">{errors.staff_id.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shift-date">Shift date *</Label>
            <Input
              id="shift-date"
              type="date"
              {...register('shift_date', {
                onChange: (e) => {
                  const d = e.target.value as string;
                  if (d) {
                    const s = watch('start_time') ?? '';
                    const en = watch('end_time') ?? '';
                    if (s) setValue('start_time', `${d}T${s.slice(11) || '09:00'}`);
                    if (en) setValue('end_time', `${d}T${en.slice(11) || '18:00'}`);
                  }
                },
              })}
            />
            {errors.shift_date && <p className="text-xs text-destructive">{errors.shift_date.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shift-start">Starts *</Label>
              <Input id="shift-start" type="datetime-local" {...register('start_time')} />
              {errors.start_time && <p className="text-xs text-destructive">{errors.start_time.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-end">Ends *</Label>
              <Input id="shift-end" type="datetime-local" {...register('end_time')} />
              {errors.end_time && <p className="text-xs text-destructive">{errors.end_time.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shift-notes">Field notes for the team</Label>
            <Textarea
              id="shift-notes"
              rows={2}
              placeholder="e.g. Bring activation kit, check in with mall ops at 08:45."
              {...register('field_notes')}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              Schedule shift
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
