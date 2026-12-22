'use client';

import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Activity,
  BookOpen,
  Download,
  Eye,
  FileJson,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react';
import { can, type AuditLog } from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useAuditLogs, useProfiles } from '@/lib/queries';
import { downloadCsv, formatDateTime, relativeTime } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Avatar } from '@/components/avatar';
import { DataTable } from '@/components/data-table';
import { NoAccess } from '@/components/no-access';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const TABLE_LABELS: Record<string, string> = {
  expense_claims: 'Expense claims',
  journal_entries: 'Journal entries',
  accounts: 'Chart of accounts',
  entity_members: 'Members',
  projects: 'Projects',
  workforce_shifts: 'Workforce shifts',
  entities: 'Entities',
};

const ACTION_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'info' | 'secondary'> = {
  INSERT: 'success',
  UPDATE: 'warning',
  DELETE: 'destructive',
  APPROVE: 'info',
};

function tableLabel(name: string): string {
  return TABLE_LABELS[name] ?? name.replace(/_/g, ' ');
}

function JsonBlock({ label, value }: { label: string; value: Record<string, unknown> | null | undefined }) {
  if (!value) {
    return (
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
          No snapshot recorded.
        </div>
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-[#0a1c26] p-3 font-mono text-[11px] leading-relaxed text-teal-100">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

export default function AuditPage() {
  const { activeRole } = useApp();
  const { data: logs = [], isLoading } = useAuditLogs();
  const { data: profiles = [] } = useProfiles();

  const [tableFilter, setTableFilter] = useState<string>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const actorName = (id?: string | null) => {
    if (!id) return 'System / database trigger';
    return profiles.find((p) => p.id === id)?.full_name ?? 'Unknown user';
  };

  const tables = useMemo(() => Array.from(new Set(logs.map((l) => l.table_name))).sort(), [logs]);
  const actions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))).sort(), [logs]);

  const filtered = useMemo(
    () =>
      logs.filter(
        (l) =>
          (tableFilter === 'all' || l.table_name === tableFilter) &&
          (actionFilter === 'all' || l.action === actionFilter),
      ),
    [actionFilter, logs, tableFilter],
  );

  const stats = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return {
      total: logs.length,
      claims: logs.filter((l) => l.table_name === 'expense_claims').length,
      journals: logs.filter((l) => l.table_name === 'journal_entries').length,
      today: logs.filter((l) => new Date(l.created_at).getTime() >= startOfToday.getTime()).length,
    };
  }, [logs]);

  const exportCsv = () => {
    downloadCsv(
      `nexledger-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Timestamp', 'Actor', 'Table', 'Action', 'Record ID', 'New data'],
      filtered.map((l) => [
        l.created_at,
        actorName(l.actor_id),
        l.table_name,
        l.action,
        l.record_id,
        l.new_data ? JSON.stringify(l.new_data) : '',
      ]),
    );
  };

  if (!can(activeRole, 'view_audit')) {
    return <NoAccess role={activeRole} resource="the audit trail" />;
  }

  const columns: ColumnDef<AuditLog>[] = [
    {
      id: 'time',
      header: 'When',
      accessorKey: 'created_at',
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="text-[13px] font-medium text-foreground">{relativeTime(row.original.created_at)}</p>
          <p className="text-[11px] text-muted-foreground">{formatDateTime(row.original.created_at)}</p>
        </div>
      ),
    },
    {
      id: 'actor',
      header: 'Actor',
      accessorFn: (row) => actorName(row.actor_id),
      cell: ({ row }) => {
        const name = actorName(row.original.actor_id);
        return (
          <div className="flex items-center gap-2">
            {row.original.actor_id ? (
              <Avatar name={name} size="sm" />
            ) : (
              <span className="flex size-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <Activity className="size-3.5" />
              </span>
            )}
            <span className="truncate text-[13px] text-foreground">{name}</span>
          </div>
        );
      },
    },
    {
      id: 'table',
      header: 'Table',
      accessorKey: 'table_name',
      cell: ({ row }) => (
        <Badge variant={row.original.table_name === 'journal_entries' ? 'default' : 'secondary'}>
          {row.original.table_name === 'journal_entries' ? (
            <BookOpen className="size-3" />
          ) : row.original.table_name === 'expense_claims' ? (
            <ReceiptText className="size-3" />
          ) : null}
          {tableLabel(row.original.table_name)}
        </Badge>
      ),
    },
    {
      id: 'action',
      header: 'Action',
      accessorKey: 'action',
      cell: ({ row }) => (
        <Badge variant={ACTION_VARIANT[row.original.action] ?? 'outline'}>{row.original.action}</Badge>
      ),
    },
    {
      id: 'record',
      header: 'Record',
      accessorKey: 'record_id',
      enableSorting: false,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-muted-foreground" title={row.original.record_id}>
          {row.original.record_id.slice(0, 8)}…{row.original.record_id.slice(-4)}
        </span>
      ),
    },
    {
      id: 'view',
      header: '',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            setSelected(row.original);
          }}
        >
          <Eye className="size-3.5" /> Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Trail"
        description="An append-only, tamper-evident log of every financial mutation in this entity — who changed what, when, and the before/after JSON snapshots."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total audit events" value={String(stats.total)} icon={ShieldCheck} tone="teal" loading={isLoading} hint="All time, this entity" />
        <StatCard title="Expense claim events" value={String(stats.claims)} icon={ReceiptText} tone="amber" loading={isLoading} hint="Submissions, approvals, rejections" />
        <StatCard title="Journal entry events" value={String(stats.journals)} icon={BookOpen} tone="indigo" loading={isLoading} hint="Manual and auto-posted entries" />
        <StatCard title="Recorded today" value={String(stats.today)} icon={Activity} tone="sky" loading={isLoading} hint="Since midnight local time" />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Search actor, record ID, action…"
        initialSorting={[{ id: 'time', desc: true }]}
        pageSize={10}
        getRowId={(row) => row.id}
        onRowClick={(log) => setSelected(log)}
        toolbar={
          <>
            <Select value={tableFilter} onValueChange={setTableFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tables</SelectItem>
                {tables.map((t) => (
                  <SelectItem key={t} value={t}>
                    {tableLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                {actions.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
        empty={
          <EmptyState
            icon={ShieldCheck}
            title="No audit events"
            description="Approve a claim or post a journal entry and the immutable audit records will show up here."
          />
        }
      />

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileJson className="size-4.5 text-primary" /> Audit record
            </DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{actorName(selected?.actor_id)}</span>{' '}
              {selected?.action === 'INSERT' ? 'created' : selected?.action === 'UPDATE' ? 'updated' : selected?.action?.toLowerCase()}{' '}
              a record in <span className="font-medium text-foreground">{selected ? tableLabel(selected.table_name) : ''}</span>
              {selected ? ` · ${formatDateTime(selected.created_at)}` : ''}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Table</p>
                  <p className="mt-1 font-mono text-xs text-foreground">{selected.table_name}</p>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Action</p>
                  <p className="mt-1">
                    <Badge variant={ACTION_VARIANT[selected.action] ?? 'outline'}>{selected.action}</Badge>
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Actor</p>
                  <p className="mt-1 truncate text-xs text-foreground">{actorName(selected.actor_id)}</p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Record ID</p>
                <p className="mt-1 break-all font-mono text-xs text-foreground">{selected.record_id}</p>
              </div>

              <JsonBlock label="Previous data (old_data)" value={selected.old_data} />
              <JsonBlock label="New data (new_data)" value={selected.new_data} />

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Audit rows are written by database triggers and cannot be edited or deleted by any user role. They are
                readable only by Owners and Finance Admins within the entity.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
