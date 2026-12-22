'use client';

import { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  FolderKanban,
  MapPin,
  ReceiptText,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { can, formatMoney, round2, type Project } from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useClaims, useProjects, useProfiles, useShifts } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Avatar } from '@/components/avatar';
import { ProjectFormDialog } from '@/components/projects/project-form-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

export default function ProjectsPage() {
  const { activeRole, activeEntity } = useApp();
  const { data: projects = [], isLoading } = useProjects();
  const { data: claims = [] } = useClaims();
  const { data: shifts = [] } = useShifts();
  const { data: profiles = [] } = useProfiles();
  const [filter, setFilter] = useState<'all' | 'active'>('all');

  const currency = activeEntity?.base_currency ?? 'AED';
  const canManage = can(activeRole, 'manage_projects');
  const profileName = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? 'Unknown';

  const projectStats = useMemo(() => {
    const map = new Map<
      string,
      { spent: number; pending: number; approvedCount: number; pendingCount: number; shifts: number; staff: Set<string> }
    >();
    for (const p of projects) {
      map.set(p.id, { spent: 0, pending: 0, approvedCount: 0, pendingCount: 0, shifts: 0, staff: new Set() });
    }
    for (const c of claims) {
      if (!c.project_id) continue;
      const s = map.get(c.project_id);
      if (!s) continue;
      const base = round2(c.gross_amount * c.exchange_rate);
      if (c.status === 'approved' || c.status === 'paid') {
        s.spent += base;
        s.approvedCount += 1;
      } else if (c.status === 'submitted') {
        s.pending += base;
        s.pendingCount += 1;
      }
    }
    for (const sh of shifts) {
      const s = map.get(sh.project_id);
      if (!s) continue;
      s.shifts += 1;
      s.staff.add(sh.staff_id);
    }
    return map;
  }, [claims, projects, shifts]);

  const visible = useMemo(
    () => (filter === 'active' ? projects.filter((p) => p.is_active) : projects),
    [filter, projects],
  );

  const totals = useMemo(() => {
    const budget = projects.reduce((s, p) => s + p.budget_amount, 0);
    let spent = 0;
    let pending = 0;
    for (const s of projectStats.values()) {
      spent += s.spent;
      pending += s.pending;
    }
    return {
      budget: round2(budget),
      spent: round2(spent),
      pending: round2(pending),
      active: projects.filter((p) => p.is_active).length,
      staff: new Set(shifts.map((s) => s.staff_id)).size,
    };
  }, [projectStats, projects, shifts]);

  const renderProject = (project: Project) => {
    const s = projectStats.get(project.id) ?? {
      spent: 0,
      pending: 0,
      approvedCount: 0,
      pendingCount: 0,
      shifts: 0,
      staff: new Set<string>(),
    };
    const used = project.budget_amount > 0 ? Math.min(100, (s.spent / project.budget_amount) * 100) : 0;
    const remaining = round2(project.budget_amount - s.spent);
    const overBudget = remaining < 0;
    const staffList = [...s.staff].slice(0, 4);

    return (
      <Card key={project.id} className="flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 p-5 pb-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
              <FolderKanban className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground">{project.name}</h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{project.client_name}</p>
              {project.location_name && (
                <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                  <MapPin className="size-3 shrink-0" /> {project.location_name}
                </p>
              )}
            </div>
          </div>
          <Badge variant={project.is_active ? 'success' : 'secondary'}>{project.is_active ? 'Active' : 'Closed'}</Badge>
        </div>

        <CardContent className="flex-1 space-y-4 pt-0">
          {/* Budget bar */}
          <div>
            <div className="mb-1.5 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Budget used</p>
                <p className="num text-lg font-semibold text-foreground">
                  {formatMoney(s.spent, currency)}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    of {formatMoney(project.budget_amount, currency)}
                  </span>
                </p>
              </div>
              <span
                className={cn(
                  'num text-xs font-semibold',
                  overBudget ? 'text-rose-600' : used > 80 ? 'text-amber-600' : 'text-emerald-600',
                )}
              >
                {overBudget ? 'Over budget' : `${used.toFixed(0)}%`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  overBudget ? 'bg-rose-500' : used > 80 ? 'bg-amber-500' : 'bg-teal-500',
                )}
                style={{ width: `${Math.max(2, Math.min(100, used))}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                {overBudget
                  ? `Over by ${formatMoney(Math.abs(remaining), currency)}`
                  : `${formatMoney(remaining, currency)} remaining`}
              </span>
              {s.pending > 0 && (
                <span className="text-amber-700">{formatMoney(s.pending, currency)} pending approval</span>
              )}
            </div>
          </div>

          {/* Mini stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                <ReceiptText className="size-3" /> Claims
              </p>
              <p className="num mt-0.5 text-sm font-semibold text-foreground">{s.approvedCount}</p>
              <p className="text-[10px] text-muted-foreground">approved</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                <CalendarClock className="size-3" /> Shifts
              </p>
              <p className="num mt-0.5 text-sm font-semibold text-foreground">{s.shifts}</p>
              <p className="text-[10px] text-muted-foreground">scheduled</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                <Users className="size-3" /> Staff
              </p>
              <p className="num mt-0.5 text-sm font-semibold text-foreground">{s.staff.size}</p>
              <p className="text-[10px] text-muted-foreground">assigned</p>
            </div>
          </div>

          {/* Team */}
          {staffList.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {staffList.map((id) => (
                  <Avatar key={id} name={profileName(id)} size="sm" className="ring-2 ring-card" />
                ))}
              </div>
              <span className="truncate text-[11px] text-muted-foreground">
                {staffList.map((id) => profileName(id).split(' ')[0]).join(', ')}
                {s.staff.size > staffList.length ? ` +${s.staff.size - staffList.length}` : ''}
              </span>
            </div>
          )}

          {(project.latitude != null || project.longitude != null) && (
            <p className="font-mono text-[10px] text-muted-foreground">
              GPS {project.latitude?.toFixed(5) ?? '—'}, {project.longitude?.toFixed(5) ?? '—'}
            </p>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Campaigns"
        description="Track field activations against budget. Approved and paid expense claims roll up into project spend automatically."
        actions={
          <>
            <div className="inline-flex rounded-xl bg-muted p-1">
              {(['all', 'active'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    'cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize transition-all',
                    filter === f ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f === 'all' ? `All (${projects.length})` : `Active (${totals.active})`}
                </button>
              ))}
            </div>
            {canManage && <ProjectFormDialog />}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Active projects" value={`${totals.active} / ${projects.length}`} icon={Briefcase} tone="teal" loading={isLoading} hint="Open campaigns & retainers" />
        <StatCard title="Total budget" value={formatMoney(totals.budget, currency)} icon={Target} tone="indigo" loading={isLoading} hint="Across all projects" />
        <StatCard
          title="Approved spend"
          value={formatMoney(totals.spent, currency)}
          icon={TrendingUp}
          tone="amber"
          loading={isLoading}
          hint={
            totals.budget > 0
              ? `${((totals.spent / totals.budget) * 100).toFixed(1)}% of total budget used`
              : 'No budgets set'
          }
        />
        <StatCard
          title="Field team assigned"
          value={String(totals.staff)}
          icon={Users}
          tone="sky"
          loading={isLoading}
          hint={`${shifts.length} shifts scheduled · ${formatMoney(totals.pending, currency)} pending`}
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'No active projects'}
          description={
            projects.length === 0
              ? 'Create your first project or campaign to start assigning shifts and tracking spend against budget.'
              : 'Switch to “All” to see closed projects, or create a new campaign.'
          }
          action={canManage ? <ProjectFormDialog /> : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visible.map(renderProject)}</div>
      )}
    </div>
  );
}
