'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { BookOpen, CheckCircle2, Download, FilePlus2, Scale } from 'lucide-react';
import {
  can,
  formatMoney,
  monthStart,
  round2,
  type JournalEntry,
  type JournalStatus,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useAccounts, useJournals, useProfiles } from '@/lib/queries';
import { cn, downloadCsv, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { DataTable } from '@/components/data-table';
import { NoAccess } from '@/components/no-access';
import { JournalStatusBadge } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { JournalDetailDialog } from '@/components/ledger/journal-detail-dialog';

type StatusFilter = 'all' | JournalStatus;

export default function LedgerPage() {
  const { activeRole, activeEntity } = useApp();
  const { data: journals, isLoading } = useJournals();
  const { data: accounts = [] } = useAccounts();
  const { data: profiles = [] } = useProfiles();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<JournalEntry | null>(null);

  const currency = activeEntity?.base_currency ?? 'AED';
  const entries = journals?.entries ?? [];
  const lines = journals?.lines ?? [];

  const stats = useMemo(() => {
    const posted = entries.filter((e) => e.status === 'posted');
    const postedIds = new Set(posted.map((e) => e.id));
    const postedLines = lines.filter((l) => postedIds.has(l.journal_entry_id));
    const debit = round2(postedLines.reduce((s, l) => s + l.debit_base, 0));
    const credit = round2(postedLines.reduce((s, l) => s + l.credit_base, 0));
    const month = monthStart(new Date().toISOString());
    const monthCount = posted.filter((e) => e.entry_date.slice(0, 7) === month.slice(0, 7)).length;
    const autoPosted = entries.filter((e) => e.reference_type === 'EXPENSE_CLAIM').length;
    return { postedCount: posted.length, debit, credit, monthCount, autoPosted };
  }, [entries, lines]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? entries : entries.filter((e) => e.status === statusFilter)),
    [entries, statusFilter],
  );

  const lineTotal = (entryId: string) =>
    round2(lines.filter((l) => l.journal_entry_id === entryId).reduce((s, l) => s + l.debit_base, 0));
  const lineCount = (entryId: string) => lines.filter((l) => l.journal_entry_id === entryId).length;

  const exportCsv = () => {
    downloadCsv(
      `nexledger-general-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Entry number', 'Entry date', 'Description', 'Reference', 'Currency', 'Exchange rate', 'Status', 'Debit (base)', 'Credit (base)'],
      filtered.map((e) => [
        e.entry_number,
        e.entry_date,
        e.description,
        e.reference_type ?? '',
        e.currency,
        e.exchange_rate,
        e.status,
        lineTotal(e.id),
        lineTotal(e.id),
      ]),
    );
  };

  if (!can(activeRole, 'view_ledger')) {
    return <NoAccess role={activeRole} resource="the General Ledger" />;
  }

  const columns: ColumnDef<JournalEntry>[] = [
    {
      id: 'entry',
      header: 'Entry',
      accessorFn: (row) => `${row.entry_number} ${row.description}`,
      cell: ({ row }) => (
        <div className="min-w-[220px] max-w-[380px]">
          <p className="truncate text-[13px] font-medium text-foreground">{row.original.description}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">{row.original.entry_number}</p>
        </div>
      ),
    },
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'entry_date',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.original.entry_date)}</span>
      ),
    },
    {
      id: 'reference',
      header: 'Source',
      accessorKey: 'reference_type',
      cell: ({ row }) => {
        const rt = row.original.reference_type;
        if (rt === 'EXPENSE_CLAIM')
          return (
            <Badge variant="default">
              <CheckCircle2 className="size-3" /> Auto · Expense claim
            </Badge>
          );
        return <Badge variant="secondary">{rt ? rt.replace(/_/g, ' ').toLowerCase() : 'Manual'}</Badge>;
      },
    },
    {
      id: 'currency',
      header: 'Currency',
      accessorKey: 'currency',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-foreground">
          {row.original.currency}
          {row.original.currency !== currency && (
            <span className="block text-[11px] text-muted-foreground">rate {row.original.exchange_rate}</span>
          )}
        </span>
      ),
    },
    {
      id: 'lines',
      header: 'Lines',
      accessorFn: (row) => lineCount(row.id),
      meta: { align: 'right' },
      cell: ({ row }) => <span className="num text-xs text-muted-foreground">{lineCount(row.original.id)}</span>,
    },
    {
      id: 'amount',
      header: `Amount (${currency})`,
      accessorFn: (row) => lineTotal(row.id),
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="num whitespace-nowrap text-[13px] font-semibold text-foreground">
          {formatMoney(lineTotal(row.original.id), currency)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <JournalStatusBadge status={row.original.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="General Ledger"
        description="Every posted journal entry in this entity, in base currency. Approved expense claims appear here automatically."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download /> Export CSV
            </Button>
            {can(activeRole, 'manage_ledger') && (
              <Button asChild>
                <Link href="/ledger/new">
                  <FilePlus2 /> New journal entry
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Posted journal entries"
          value={String(stats.postedCount)}
          icon={BookOpen}
          tone="teal"
          loading={isLoading}
          hint={`${stats.monthCount} dated this month`}
        />
        <StatCard
          title="Total debits (posted)"
          value={formatMoney(stats.debit, currency)}
          icon={Scale}
          tone="indigo"
          loading={isLoading}
          hint="All posted entries, converted to base"
        />
        <StatCard
          title="Total credits (posted)"
          value={formatMoney(stats.credit, currency)}
          icon={Scale}
          tone="sky"
          loading={isLoading}
          hint={
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                Math.abs(stats.debit - stats.credit) < 0.01 ? 'text-emerald-600' : 'text-destructive',
              )}
            >
              <CheckCircle2 className="size-3.5" />
              {Math.abs(stats.debit - stats.credit) < 0.01 ? 'Books are balanced' : 'Out of balance'}
            </span>
          }
        />
        <StatCard
          title="Auto-posted from claims"
          value={String(stats.autoPosted)}
          icon={CheckCircle2}
          tone="amber"
          loading={isLoading}
          hint="Created by the approval workflow"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Search entries, numbers, descriptions…"
        initialSorting={[{ id: 'date', desc: true }]}
        pageSize={10}
        getRowId={(row) => row.id}
        onRowClick={(entry) => setSelected(entry)}
        toolbar={
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="void">Void</SelectItem>
            </SelectContent>
          </Select>
        }
        empty={
          <EmptyState
            icon={BookOpen}
            title="No journal entries yet"
            description={
              can(activeRole, 'manage_ledger')
                ? 'Post a manual journal or approve an expense claim to see entries here.'
                : 'Approved expense claims will appear here automatically.'
            }
            action={
              can(activeRole, 'manage_ledger') ? (
                <Button asChild>
                  <Link href="/ledger/new">
                    <FilePlus2 /> New journal entry
                  </Link>
                </Button>
              ) : undefined
            }
          />
        }
      />

      <JournalDetailDialog
        entry={selected}
        lines={lines}
        accounts={accounts}
        profiles={profiles}
        baseCurrency={currency}
        open={Boolean(selected)}
        onOpenChange={(o) => {
          if (!o) setSelected(null);
        }}
      />
    </div>
  );
}
