'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Plus,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  formatMoney,
  round2,
  type ExpenseClaim,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useClaims, useInvalidateAll, useProjects, useShifts } from '@/lib/queries';
import { formatDateTime, formatTime } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { ClaimFormDialog } from '@/components/claims/claim-form-dialog';
import { ClaimDetailDialog } from '@/components/claims/claim-detail-dialog';
import { ClaimStatusBadge, ShiftStatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';

export function StaffDashboard() {
  const { auth, activeEntity } = useApp();
  const currency = activeEntity?.base_currency ?? 'AED';
  const { data: claims = [], isLoading: claimsLoading } = useClaims();
  const { data: shifts = [], isLoading: shiftsLoading } = useShifts();
  const { data: projects = [] } = useProjects();
  const invalidate = useInvalidateAll();
  const [claimOpen, setClaimOpen] = useState(false);
  const [detailClaim, setDetailClaim] = useState<ExpenseClaim | null>(null);

  const userId = auth?.profile.id;
  const myClaims = useMemo(
    () => claims.filter((c) => c.submitted_by === userId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [claims, userId],
  );
  const myShifts = useMemo(
    () =>
      shifts
        .filter((s) => s.staff_id === userId)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [shifts, userId],
  );

  const upcoming = myShifts.filter((s) => s.status === 'scheduled' || s.status === 'checked_in');
  const nextShift = upcoming[0] ?? null;
  const nextProject = nextShift ? projects.find((p) => p.id === nextShift.project_id) : null;

  const submitted = myClaims.filter((c) => c.status === 'submitted');
  const approvedUnpaid = myClaims.filter((c) => c.status === 'approved');
  const paid = myClaims.filter((c) => c.status === 'paid');

  const sumBase = (list: ExpenseClaim[]) =>
    list.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0);

  const clockMutation = useMutation({
    mutationFn: ({ shiftId, status }: { shiftId: string; status: 'checked_in' | 'completed' }) =>
      api.updateShiftStatus(shiftId, status),
    onSuccess: (shift) => {
      toast.success(shift.status === 'checked_in' ? 'Clocked in' : 'Shift completed', {
        description:
          shift.status === 'checked_in'
            ? 'GPS location captured and manager notified.'
            : 'Thanks! Your hours have been recorded.',
      });
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update shift'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${auth?.profile.full_name.split(' ')[0] ?? 'there'}`}
        description={`Your field workspace at ${activeEntity?.name ?? 'NexLedger'} — submit expenses, track approvals and manage your shifts.`}
        actions={
          <Button onClick={() => setClaimOpen(true)}>
            <Plus /> Submit expense claim
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Claims awaiting approval"
          value={String(submitted.length)}
          icon={Clock3}
          tone="amber"
          loading={claimsLoading}
          hint={`${formatMoney(sumBase(submitted), currency)} pending review`}
        />
        <StatCard
          title="Approved — awaiting payout"
          value={formatMoney(sumBase(approvedUnpaid), currency)}
          icon={Wallet}
          tone="sky"
          loading={claimsLoading}
          hint={`${approvedUnpaid.length} claim${approvedUnpaid.length === 1 ? '' : 's'} posted to the ledger`}
        />
        <StatCard
          title="Reimbursed to date"
          value={formatMoney(sumBase(paid), currency)}
          icon={CheckCircle2}
          tone="teal"
          loading={claimsLoading}
          hint={`${paid.length} paid claim${paid.length === 1 ? '' : 's'}`}
        />
        <StatCard
          title="Upcoming shifts"
          value={String(upcoming.length)}
          icon={CalendarClock}
          tone="indigo"
          loading={shiftsLoading}
          hint={nextShift ? `Next: ${formatDateTime(nextShift.start_time)}` : 'No shifts scheduled'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Next shift */}
        <Card className="overflow-hidden lg:col-span-2">
          <div className="relative bg-gradient-to-br from-[#0a1c26] via-[#0d2b32] to-[#0f4c46] p-5 text-white">
            <div className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
            <div className="relative flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-200/80">
                <CalendarClock className="size-3.5" /> Next shift
              </p>
              {nextShift && <ShiftStatusBadge status={nextShift.status} />}
            </div>
            {nextShift ? (
              <div className="relative mt-4">
                <p className="text-lg font-semibold tracking-tight">{nextProject?.name ?? 'Assigned project'}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                  <MapPin className="size-3.5" /> {nextProject?.location_name ?? 'Location to be confirmed'}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
                  <span className="font-medium">{formatDateTime(nextShift.start_time)}</span>
                  <span className="text-slate-400">
                    to {formatTime(nextShift.end_time)}
                  </span>
                </div>
                {nextShift.field_notes && (
                  <p className="mt-3 rounded-lg bg-white/[0.07] px-3 py-2 text-xs leading-relaxed text-slate-300">
                    {nextShift.field_notes}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {nextShift.status === 'scheduled' && (
                    <Button
                      variant="success"
                      onClick={() => clockMutation.mutate({ shiftId: nextShift.id, status: 'checked_in' })}
                      disabled={clockMutation.isPending}
                    >
                      {clockMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
                      Clock in with GPS
                    </Button>
                  )}
                  {nextShift.status === 'checked_in' && (
                    <Button
                      variant="secondary"
                      onClick={() => clockMutation.mutate({ shiftId: nextShift.id, status: 'completed' })}
                      disabled={clockMutation.isPending}
                    >
                      {clockMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      Clock out &amp; complete
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="relative mt-6 pb-4">
                <p className="text-base font-medium">No upcoming shifts</p>
                <p className="mt-1 text-sm text-slate-400">Your manager will assign your next activation here.</p>
              </div>
            )}
          </div>
        </Card>

        {/* My shifts */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>My schedule</CardTitle>
              <CardDescription>Shifts assigned to you, with GPS attendance</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {shiftsLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)
            ) : myShifts.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No shifts yet" description="Assigned shifts will appear here." />
            ) : (
              myShifts.slice(0, 5).map((s) => {
                const project = projects.find((p) => p.id === s.project_id);
                return (
                  <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
                    <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-muted text-center">
                      <span className="text-[9px] font-semibold uppercase text-muted-foreground">
                        {new Date(s.shift_date).toLocaleDateString('en-US', { month: 'short' })}
                      </span>
                      <span className="text-sm font-bold leading-none text-foreground">
                        {new Date(s.shift_date).getDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground">{project?.name ?? 'Project'}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {formatTime(s.start_time)}–{formatTime(s.end_time)} · {project?.location_name ?? '—'}
                      </p>
                    </div>
                    {s.sales_reported > 0 && (
                      <span className="num flex items-center gap-1 text-xs font-medium text-teal-700">
                        <TrendingUp className="size-3.5" /> {formatMoney(s.sales_reported, currency, { compact: true })}
                      </span>
                    )}
                    <ShiftStatusBadge status={s.status} />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* My claims */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>My expense claims</CardTitle>
            <CardDescription>Track reimbursement status — updates live when your manager reviews</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setClaimOpen(true)}>
            <Plus /> New claim
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {claimsLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)
          ) : myClaims.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No expense claims yet"
              description="Snap a receipt from the field and submit your first reimbursement."
              action={
                <Button onClick={() => setClaimOpen(true)}>
                  <Plus /> Submit expense claim
                </Button>
              }
            />
          ) : (
            myClaims.map((claim) => (
              <button
                key={claim.id}
                type="button"
                onClick={() => setDetailClaim(claim)}
                className="flex w-full cursor-pointer flex-wrap items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:border-teal-300 hover:bg-muted/30"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <ReceiptText className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-foreground">{claim.title}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {claim.merchant_name || 'No merchant'} · {claim.expense_date}
                  </span>
                </span>
                <span className="num text-sm font-semibold text-foreground">
                  {formatMoney(claim.gross_amount, claim.currency)}
                </span>
                <ClaimStatusBadge status={claim.status} />
              </button>
            ))
          )}
        </CardContent>
      </Card>

      <ClaimFormDialog open={claimOpen} onOpenChange={setClaimOpen} />
      <ClaimDetailDialog
        claim={detailClaim}
        open={Boolean(detailClaim)}
        onOpenChange={(o) => {
          if (!o) setDetailClaim(null);
        }}
      />
    </div>
  );
}
