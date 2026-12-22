'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  LogIn,
  LogOut,
  MapPin,
  PlayCircle,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  can,
  formatMoney,
  SHIFT_STATUSES,
  type ShiftStatus,
  type WorkforceShift,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useInvalidateAll, useProfiles, useProjects, useShifts } from '@/lib/queries';
import { cn, formatDate, formatDateTime, formatTime } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Avatar } from '@/components/avatar';
import { ShiftFormDialog } from '@/components/workforce/shift-form-dialog';
import { ShiftStatusBadge } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Scope = 'upcoming' | 'all';

function StatusAction({
  shift,
  canManage,
  isOwn,
  busy,
  onUpdate,
}: {
  shift: WorkforceShift;
  canManage: boolean;
  isOwn: boolean;
  busy: boolean;
  onUpdate: (shiftId: string, status: ShiftStatus) => void;
}) {
  if (shift.status === 'completed' || shift.status === 'cancelled') return null;
  if (!canManage && !isOwn) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shift.status === 'scheduled' && (canManage || isOwn) && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => onUpdate(shift.id, 'checked_in')}>
          <LogIn className="size-3.5" /> {isOwn ? 'Clock in' : 'Check in'}
        </Button>
      )}
      {shift.status === 'checked_in' && (canManage || isOwn) && (
        <Button size="sm" variant="success" disabled={busy} onClick={() => onUpdate(shift.id, 'completed')}>
          <LogOut className="size-3.5" /> {isOwn ? 'Clock out' : 'Complete'}
        </Button>
      )}
      {canManage && (
        <Button
          size="sm"
          variant="ghost"
          className="text-rose-700 hover:bg-rose-50"
          disabled={busy}
          onClick={() => onUpdate(shift.id, 'cancelled')}
        >
          <XCircle className="size-3.5" /> Cancel
        </Button>
      )}
    </div>
  );
}

export default function WorkforcePage() {
  const { activeRole, activeEntity, auth } = useApp();
  const { data: shifts = [], isLoading } = useShifts();
  const { data: projects = [] } = useProjects();
  const { data: profiles = [] } = useProfiles();
  const invalidate = useInvalidateAll();

  const [statusFilter, setStatusFilter] = useState<'all' | ShiftStatus>('all');
  const [scope, setScope] = useState<Scope>('upcoming');

  const currency = activeEntity?.base_currency ?? 'AED';
  const canManage = can(activeRole, 'manage_shifts');
  const userId = auth?.profile.id;
  const isStaff = activeRole === 'field_staff';

  const profileName = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? 'Team member';
  const projectOf = (id: string) => projects.find((p) => p.id === id);

  const visibleShifts = useMemo(() => {
    let list = isStaff ? shifts.filter((s) => s.staff_id === userId) : shifts;
    if (scope === 'upcoming') {
      list = list.filter((s) => s.status === 'scheduled' || s.status === 'checked_in');
    }
    if (statusFilter !== 'all') list = list.filter((s) => s.status === statusFilter);
    const order: Record<ShiftStatus, number> = { checked_in: 0, scheduled: 1, completed: 2, cancelled: 3 };
    return [...list].sort(
      (a, b) =>
        order[a.status] - order[b.status] ||
        (scope === 'upcoming'
          ? a.start_time.localeCompare(b.start_time)
          : b.start_time.localeCompare(a.start_time)),
    );
  }, [isStaff, scope, shifts, statusFilter, userId]);

  const stats = useMemo(() => {
    const base = isStaff ? shifts.filter((s) => s.staff_id === userId) : shifts;
    const scheduled = base.filter((s) => s.status === 'scheduled').length;
    const active = base.filter((s) => s.status === 'checked_in').length;
    const completed = base.filter((s) => s.status === 'completed');
    const sales = completed.reduce((s, x) => s + x.sales_reported, 0);
    const hours = completed.reduce(
      (s, x) => s + Math.max(0, (new Date(x.end_time).getTime() - new Date(x.start_time).getTime()) / 3_600_000),
      0,
    );
    return {
      scheduled,
      active,
      completed: completed.length,
      sales,
      hours,
      staff: new Set(base.map((s) => s.staff_id)).size,
    };
  }, [isStaff, shifts, userId]);

  const mutation = useMutation({
    mutationFn: ({ shiftId, status }: { shiftId: string; status: ShiftStatus }) => api.updateShiftStatus(shiftId, status),
    onSuccess: (shift) => {
      const messages: Record<ShiftStatus, string> = {
        scheduled: 'Shift rescheduled',
        checked_in: 'Clocked in — GPS location captured',
        completed: 'Shift completed',
        cancelled: 'Shift cancelled',
      };
      toast.success(messages[shift.status]);
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update shift'),
  });

  const handleUpdate = (shiftId: string, status: ShiftStatus) => mutation.mutate({ shiftId, status });

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'My Shifts' : 'Workforce & Shifts'}
        description={
          isStaff
            ? 'Your assigned activations. Clock in from site, capture GPS attendance and track reported sales.'
            : `Schedule field teams across projects, monitor GPS clock-ins and see sales reported from completed shifts in ${currency}.`
        }
        actions={canManage ? <ShiftFormDialog /> : undefined}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Scheduled" value={String(stats.scheduled)} icon={CalendarClock} tone="amber" loading={isLoading} hint="Awaiting check-in" />
        <StatCard title="On shift now" value={String(stats.active)} icon={MapPin} tone="teal" loading={isLoading} hint="Checked in from the field" />
        <StatCard
          title="Completed shifts"
          value={String(stats.completed)}
          icon={CheckCircle2}
          tone="indigo"
          loading={isLoading}
          hint={`${stats.hours.toFixed(1)} scheduled hours logged`}
        />
        <StatCard
          title="Field sales reported"
          value={formatMoney(stats.sales, currency)}
          icon={TrendingUp}
          tone="sky"
          loading={isLoading}
          hint={isStaff ? 'From your completed shifts' : `${stats.staff} team member${stats.staff === 1 ? '' : 's'} scheduled`}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <TabsList>
            <TabsTrigger value="upcoming">
              <Clock3 className="size-3.5" /> Upcoming &amp; active
            </TabsTrigger>
            <TabsTrigger value="all">All history ({shifts.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Status</span>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | ShiftStatus)}>
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {SHIFT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s === 'checked_in' ? 'Checked in' : s.charAt(0).toUpperCase() + s.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : visibleShifts.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={scope === 'upcoming' ? 'No upcoming shifts' : 'No shifts match these filters'}
          description={
            scope === 'upcoming'
              ? canManage
                ? 'Schedule a shift to assign a team member to a project activation.'
                : 'Your manager will assign your next activation here.'
              : 'Try switching to “Upcoming & active” or clearing the status filter.'
          }
          action={canManage && scope === 'upcoming' ? <ShiftFormDialog /> : undefined}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleShifts.map((shift) => {
            const project = projectOf(shift.project_id);
            const isOwn = shift.staff_id === userId;
            const staffName = profileName(shift.staff_id);
            return (
              <Card key={shift.id} className={cn('overflow-hidden', shift.status === 'cancelled' && 'opacity-70')}>
                <CardHeader className="flex-row items-start justify-between gap-3 pb-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-50 text-teal-800 ring-1 ring-teal-600/10">
                      <span className="text-[9px] font-semibold uppercase tracking-wide">
                        {new Date(shift.shift_date).toLocaleDateString('en-US', { month: 'short' })}
                      </span>
                      <span className="text-base font-bold leading-none">{new Date(shift.shift_date).getDate()}</span>
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-[15px]">{project?.name ?? 'Project'}</CardTitle>
                      <CardDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{formatDate(shift.shift_date)}</span>
                        <span>·</span>
                        <span>
                          {formatTime(shift.start_time)}–{formatTime(shift.end_time)}
                        </span>
                        {project?.location_name && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3" /> {project.location_name}
                            </span>
                          </>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                  <ShiftStatusBadge status={shift.status} />
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 rounded-full border border-border bg-muted/40 py-1 pl-1 pr-2.5">
                      <Avatar name={staffName} size="sm" className="size-5 text-[8px]" />
                      <span className="font-medium text-foreground">{staffName}</span>
                      {isOwn && <Badge variant="default" className="px-1.5 py-0 text-[9px]">You</Badge>}
                    </span>
                    {project?.client_name && (
                      <span className="text-muted-foreground">
                        Client: <span className="text-foreground">{project.client_name}</span>
                      </span>
                    )}
                  </div>

                  {shift.field_notes && (
                    <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {shift.field_notes}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                    <div className="rounded-lg border border-border px-2.5 py-2">
                      <p className="text-muted-foreground">Clock in</p>
                      <p className="mt-0.5 font-medium text-foreground">
                        {shift.clock_in_at ? formatDateTime(shift.clock_in_at) : '—'}
                      </p>
                      {shift.clock_in_lat != null && (
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {shift.clock_in_lat.toFixed(4)}, {shift.clock_in_lng?.toFixed(4)}
                        </p>
                      )}
                    </div>
                    <div className="rounded-lg border border-border px-2.5 py-2">
                      <p className="text-muted-foreground">Clock out</p>
                      <p className="mt-0.5 font-medium text-foreground">
                        {shift.clock_out_at ? formatDateTime(shift.clock_out_at) : '—'}
                      </p>
                      {shift.clock_out_lat != null && (
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {shift.clock_out_lat.toFixed(4)}, {shift.clock_out_lng?.toFixed(4)}
                        </p>
                      )}
                    </div>
                    <div className="col-span-2 rounded-lg border border-border px-2.5 py-2 sm:col-span-1">
                      <p className="text-muted-foreground">Sales reported</p>
                      <p className="num mt-0.5 font-medium text-foreground">
                        {shift.sales_reported > 0 ? formatMoney(shift.sales_reported, currency) : '—'}
                      </p>
                    </div>
                  </div>

                  <StatusAction
                    shift={shift}
                    canManage={canManage}
                    isOwn={isOwn}
                    busy={mutation.isPending}
                    onUpdate={handleUpdate}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {!canManage && !isStaff && (
        <p className="text-[11px] text-muted-foreground">
          <PlayCircle className="mr-1 inline size-3.5" />
          You have read-only access to the shift schedule. Project Managers, Finance Admins and Owners can schedule and
          update shifts.
        </p>
      )}
      {!isStaff && (
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Users className="size-3.5" /> Shift status changes are reflected instantly for field staff via Supabase Realtime
          (and immediately in the demo sandbox).
        </p>
      )}
    </div>
  );
}
