'use client';

import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Clock3,
  Inbox,
  Paperclip,
  Wallet,
  XCircle,
} from 'lucide-react';
import { can, formatMoney, round2, type ExpenseClaim } from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useAccounts, useClaims, useProfiles, useProjects } from '@/lib/queries';
import { formatDate, relativeTime } from '@/lib/utils';
import { useMarkClaimPaid } from '@/hooks/use-claim-actions';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Avatar } from '@/components/avatar';
import { DataTable } from '@/components/data-table';
import { NoAccess } from '@/components/no-access';
import { ClaimStatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClaimReviewDialog } from '@/components/claims/review-claim-dialog';
import { ClaimDetailDialog } from '@/components/claims/claim-detail-dialog';

type TabKey = 'pending' | 'reviewed' | 'all';

export default function ApprovalsPage() {
  const { activeRole, activeEntity, auth } = useApp();
  const { data: claims = [], isLoading } = useClaims();
  const { data: profiles = [] } = useProfiles();
  const { data: projects = [] } = useProjects();
  const { data: accounts = [] } = useAccounts();
  const markPaid = useMarkClaimPaid();

  const [tab, setTab] = useState<TabKey>('pending');
  const [detailClaim, setDetailClaim] = useState<ExpenseClaim | null>(null);
  const [review, setReview] = useState<{ claim: ExpenseClaim; decision: 'approve' | 'reject' } | null>(null);

  const currency = activeEntity?.base_currency ?? 'AED';

  const profileName = (id?: string | null) => profiles.find((p) => p.id === id)?.full_name ?? 'Unknown';
  const projectName = (id?: string | null) => projects.find((p) => p.id === id)?.name ?? '—';

  const { pending, reviewed, stats } = useMemo(() => {
    const pending = claims
      .filter((c) => c.status === 'submitted')
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const reviewed = claims
      .filter((c) => c.status !== 'submitted')
      .sort((a, b) => (b.reviewed_at ?? b.created_at).localeCompare(a.reviewed_at ?? a.created_at));
    const pendingValue = pending.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0);
    const approvedUnpaid = claims.filter((c) => c.status === 'approved');
    const approvedUnpaidValue = approvedUnpaid.reduce((s, c) => s + round2(c.gross_amount * c.exchange_rate), 0);
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const approvedThisMonth = claims.filter(
      (c) => c.status === 'approved' && (c.reviewed_at ?? '').startsWith(monthPrefix),
    );
    return {
      pending,
      reviewed,
      stats: {
        pendingValue,
        approvedUnpaidCount: approvedUnpaid.length,
        approvedUnpaidValue,
        approvedThisMonth: approvedThisMonth.length,
      },
    };
  }, [claims]);

  if (!can(activeRole, 'review_claims')) {
    return <NoAccess role={activeRole} resource="the approval queue" />;
  }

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
            {row.original.merchant_name || 'No merchant'} · {formatDate(row.original.expense_date)}
          </p>
        </div>
      ),
    },
    {
      id: 'staff',
      header: 'Submitted by',
      accessorFn: (row) => profileName(row.submitted_by),
      cell: ({ row }) => {
        const name = profileName(row.original.submitted_by);
        return (
          <div className="flex items-center gap-2">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[13px] text-foreground">{name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{projectName(row.original.project_id)}</p>
            </div>
          </div>
        );
      },
    },
    {
      id: 'submitted',
      header: 'Submitted',
      accessorFn: (row) => row.created_at,
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">{relativeTime(row.original.created_at)}</span>
      ),
    },
    {
      id: 'receipt',
      header: 'Receipt',
      enableSorting: false,
      cell: ({ row }) =>
        row.original.receipt_path ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700">
            <Paperclip className="size-3.5" /> Attached
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">None</span>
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
            <p className="num text-[11px] text-muted-foreground">
              {c.currency !== currency
                ? `≈ ${formatMoney(round2(c.gross_amount * c.exchange_rate), currency)} base`
                : `VAT ${formatMoney(c.vat_amount, c.currency)}`}
            </p>
          </div>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <ClaimStatusBadge status={row.original.status} />,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const claim = row.original;
        if (claim.status === 'submitted') {
          return (
            <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
              <Button
                size="sm"
                variant="outline"
                className="text-rose-700 hover:bg-rose-50"
                onClick={() => openReview(claim, 'reject')}
              >
                <XCircle className="size-3.5" /> Reject
              </Button>
              <Button size="sm" variant="success" onClick={() => openReview(claim, 'approve')}>
                <CheckCircle2 className="size-3.5" /> Approve
              </Button>
            </div>
          );
        }
        if (claim.status === 'approved' && can(activeRole, 'mark_claims_paid')) {
          return (
            <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
              <Button
                size="sm"
                variant="outline"
                disabled={markPaid.isPending}
                onClick={() => markPaid.mutate(claim.id)}
              >
                <Wallet className="size-3.5" /> Mark paid
              </Button>
            </div>
          );
        }
        return null;
      },
    },
  ];

  const data = tab === 'pending' ? pending : tab === 'reviewed' ? reviewed : claims;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Command Center"
        description="Review field expense claims with receipt evidence. Approving posts a balanced double-entry journal automatically — no manual bookkeeping."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Awaiting your review"
          value={String(pending.length)}
          icon={Inbox}
          tone="amber"
          loading={isLoading}
          hint={`${formatMoney(stats.pendingValue, currency)} total value`}
        />
        <StatCard
          title="Approved this month"
          value={String(stats.approvedThisMonth)}
          icon={CheckCircle2}
          tone="teal"
          loading={isLoading}
          hint="Auto-posted to the General Ledger"
        />
        <StatCard
          title="Approved — awaiting payout"
          value={formatMoney(stats.approvedUnpaidValue, currency)}
          icon={Wallet}
          tone="sky"
          loading={isLoading}
          hint={`${stats.approvedUnpaidCount} claim${stats.approvedUnpaidCount === 1 ? '' : 's'} ready to reimburse`}
        />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
        <TabsList>
          <TabsTrigger value="pending">
            <Clock3 className="size-3.5" /> Pending
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800">
              {pending.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="reviewed">Reviewed ({reviewed.length})</TabsTrigger>
          <TabsTrigger value="all">All claims ({claims.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Search by title, merchant or staff…"
        initialSorting={tab === 'pending' ? [{ id: 'submitted', desc: false }] : [{ id: 'submitted', desc: true }]}
        pageSize={8}
        onRowClick={(claim) => setDetailClaim(claim)}
        getRowId={(row) => row.id}
        empty={
          <EmptyState
            icon={CheckCircle2}
            title={tab === 'pending' ? 'Inbox zero — nothing to approve' : 'No claims found'}
            description={
              tab === 'pending'
                ? 'New field expense claims will appear here in real time as mobile submissions arrive.'
                : 'Try a different tab or clear your search.'
            }
          />
        }
      />

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Click any row to inspect the receipt, accounting preview and full claim details. Approvals and rejections are
        recorded in the immutable audit log.
      </p>

      <ClaimDetailDialog
        claim={detailClaim}
        open={Boolean(detailClaim)}
        onOpenChange={(o) => {
          if (!o) setDetailClaim(null);
        }}
        onReview={openReview}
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
