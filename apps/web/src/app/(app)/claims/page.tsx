'use client';

import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Plus, ReceiptText, Wallet, Clock3, CheckCircle2 } from 'lucide-react';
import {
  can,
  CLAIM_STATUSES,
  formatMoney,
  round2,
  type ClaimStatus,
  type ExpenseClaim,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useClaims, useProfiles, useProjects } from '@/lib/queries';
import { downloadCsv, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Avatar } from '@/components/avatar';
import { DataTable } from '@/components/data-table';
import { ClaimStatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ClaimFormDialog } from '@/components/claims/claim-form-dialog';
import { ClaimDetailDialog } from '@/components/claims/claim-detail-dialog';
import { ClaimReviewDialog } from '@/components/claims/review-claim-dialog';

export default function ClaimsPage() {
  const { activeRole, activeEntity, auth } = useApp();
  const { data: allClaims = [], isLoading } = useClaims();
  const { data: profiles = [] } = useProfiles();
  const { data: projects = [] } = useProjects();

  const [statusFilter, setStatusFilter] = useState<'all' | ClaimStatus>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [detailClaim, setDetailClaim] = useState<ExpenseClaim | null>(null);
  const [review, setReview] = useState<{ claim: ExpenseClaim; decision: 'approve' | 'reject' } | null>(null);

  const currency = activeEntity?.base_currency ?? 'AED';
  const isStaff = activeRole === 'field_staff';
  const userId = auth?.profile.id;

  // Staff only ever see their own claims (matches RLS in Supabase mode; enforced here for the demo backend too).
  const claims = useMemo(
    () => (isStaff ? allClaims.filter((c) => c.submitted_by === userId) : allClaims),
    [allClaims, isStaff, userId],
  );

  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'Unknown';
  const projectName = (id?: string | null) => projects.find((p) => p.id === id)?.name ?? '—';

  const stats = useMemo(() => {
    const submitted = claims.filter((c) => c.status === 'submitted');
    const approved = claims.filter((c) => c.status === 'approved');
    const paid = claims.filter((c) => c.status === 'paid');
    const rejected = claims.filter((c) => c.status === 'rejected');
    const sum = (list: ExpenseClaim[]) => list.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0);
    return {
      count: claims.length,
      submittedCount: submitted.length,
      submittedValue: sum(submitted),
      approvedCount: approved.length,
      approvedValue: sum(approved),
      paidValue: sum(paid),
      rejectedCount: rejected.length,
    };
  }, [claims]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? claims : claims.filter((c) => c.status === statusFilter)),
    [claims, statusFilter],
  );

  const exportCsv = () => {
    downloadCsv(
      `nexledger-claims-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Claim ID', 'Title', 'Merchant', 'Staff', 'Project', 'Expense date', 'Currency', 'Gross', 'VAT', 'Net', 'Status', 'Journal entry', 'Reviewed at', 'Rejection reason'],
      filtered.map((c) => [
        c.id,
        c.title,
        c.merchant_name ?? '',
        profileName(c.submitted_by),
        projectName(c.project_id),
        c.expense_date,
        c.currency,
        c.gross_amount,
        c.vat_amount,
        round2(c.gross_amount - c.vat_amount),
        c.status,
        c.journal_entry_id ?? '',
        c.reviewed_at ?? '',
        c.rejection_reason ?? '',
      ]),
    );
  };

  const openReview = (claim: ExpenseClaim, decision: 'approve' | 'reject') => {
    setDetailClaim(null);
    setReview({ claim, decision });
  };

  const columns: ColumnDef<ExpenseClaim>[] = [
    {
      id: 'claim',
      header: 'Claim',
      accessorFn: (row) => `${row.title} ${row.merchant_name ?? ''}`,
      cell: ({ row }) => (
        <div className="min-w-[200px] max-w-[320px]">
          <p className="truncate text-[13px] font-medium text-foreground">{row.original.title}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {row.original.merchant_name || 'No merchant'} · {projectName(row.original.project_id)}
          </p>
        </div>
      ),
    },
    ...(!isStaff
      ? ([
          {
            id: 'staff',
            header: 'Staff',
            accessorFn: (row: ExpenseClaim) => profileName(row.submitted_by),
            cell: ({ row }: { row: { original: ExpenseClaim } }) => {
              const name = profileName(row.original.submitted_by);
              return (
                <div className="flex items-center gap-2">
                  <Avatar name={name} size="sm" />
                  <span className="text-[13px] text-foreground">{name}</span>
                </div>
              );
            },
          },
        ] as ColumnDef<ExpenseClaim>[])
      : []),
    {
      id: 'date',
      header: 'Expense date',
      accessorKey: 'expense_date',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.original.expense_date)}</span>
      ),
    },
    {
      id: 'amount',
      header: 'Amount',
      accessorFn: (row) => row.gross_amount * row.exchange_rate,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="whitespace-nowrap">
            <p className="num text-[13px] font-semibold text-foreground">{formatMoney(c.gross_amount, c.currency)}</p>
            <p className="num text-[11px] text-muted-foreground">Net {formatMoney(round2(c.gross_amount - c.vat_amount), c.currency)}</p>
          </div>
        );
      },
    },
    {
      id: 'vat',
      header: 'VAT',
      accessorKey: 'vat_amount',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="num whitespace-nowrap text-xs text-muted-foreground">
          {formatMoney(row.original.vat_amount, row.original.currency)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <ClaimStatusBadge status={row.original.status} />,
    },
    {
      id: 'journal',
      header: 'Ledger',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.journal_entry_id ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700">
            <CheckCircle2 className="size-3.5" /> Posted
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'My Expense Claims' : 'Expense Claims'}
        description={
          isStaff
            ? 'Submit receipts and track your reimbursements from submission to payout.'
            : 'Every field expense claim across projects, with live approval and reimbursement status.'
        }
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download /> Export CSV
            </Button>
            {can(activeRole, 'submit_claims') && (
              <Button onClick={() => setFormOpen(true)}>
                <Plus /> Submit expense claim
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={isStaff ? 'My claims' : 'Total claims'}
          value={String(stats.count)}
          icon={ReceiptText}
          tone="slate"
          loading={isLoading}
          hint={`${stats.submittedCount} awaiting approval · ${stats.rejectedCount} rejected`}
        />
        <StatCard
          title="Pending approval"
          value={formatMoney(stats.submittedValue, currency)}
          icon={Clock3}
          tone="amber"
          loading={isLoading}
          hint={`${stats.submittedCount} submitted claim${stats.submittedCount === 1 ? '' : 's'}`}
        />
        <StatCard
          title="Approved — awaiting payout"
          value={formatMoney(stats.approvedValue, currency)}
          icon={Wallet}
          tone="sky"
          loading={isLoading}
          hint={`${stats.approvedCount} approved, already in the ledger`}
        />
        <StatCard
          title="Reimbursed to date"
          value={formatMoney(stats.paidValue, currency)}
          icon={CheckCircle2}
          tone="teal"
          loading={isLoading}
          hint="Settled staff payables"
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Search claims, merchants, projects…"
        initialSorting={[{ id: 'date', desc: true }]}
        pageSize={8}
        getRowId={(row) => row.id}
        onRowClick={(claim) => setDetailClaim(claim)}
        toolbar={
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | ClaimStatus)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {CLAIM_STATUSES.filter((s) => s !== 'draft' || !isStaff).map((s) => (
                <SelectItem key={s} value={s}>
                  {s === 'submitted'
                    ? 'Pending approval'
                    : s.charAt(0).toUpperCase() + s.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        empty={
          <EmptyState
            icon={ReceiptText}
            title="No expense claims found"
            description={
              statusFilter === 'all'
                ? 'Submit a claim with its receipt to start the approval workflow.'
                : 'No claims match this status filter.'
            }
            action={
              statusFilter === 'all' && can(activeRole, 'submit_claims') ? (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus /> Submit expense claim
                </Button>
              ) : undefined
            }
          />
        }
      />

      <ClaimFormDialog open={formOpen} onOpenChange={setFormOpen} />
      <ClaimDetailDialog
        claim={detailClaim}
        open={Boolean(detailClaim)}
        onOpenChange={(o) => {
          if (!o) setDetailClaim(null);
        }}
        onReview={can(activeRole, 'review_claims') ? openReview : undefined}
      />
      <ClaimReviewDialog
        claim={review?.claim ?? null}
        decision={review?.decision ?? 'approve'}
        open={Boolean(review)}
        onOpenChange={(o) => {
          if (!o) setReview(null);
        }}
      />
    </div>
  );
}
