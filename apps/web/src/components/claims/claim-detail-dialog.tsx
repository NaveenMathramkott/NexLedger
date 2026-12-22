'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileImage,
  FolderKanban,
  Loader2,
  Paperclip,
  ReceiptText,
  UserRound,
  XCircle,
} from 'lucide-react';
import {
  buildClaimJournalLines,
  can,
  formatMoney,
  round2,
  type ClaimStatus,
  type ExpenseClaim,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useAccounts, useJournals, useProfiles, useProjects } from '@/lib/queries';
import { formatDate, formatDateTime } from '@/lib/utils';
import { useMarkClaimPaid } from '@/hooks/use-claim-actions';
import { Avatar } from '@/components/avatar';
import { ClaimStatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  claim: ExpenseClaim | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReview?: (claim: ExpenseClaim, decision: 'approve' | 'reject') => void;
}

function statusCopy(status: ClaimStatus): string {
  switch (status) {
    case 'submitted':
      return 'Awaiting manager review. Approving posts to the ledger automatically.';
    case 'approved':
      return 'Approved and posted to the General Ledger. Awaiting reimbursement payout.';
    case 'paid':
      return 'Reimbursement paid to the staff member.';
    case 'rejected':
      return 'Rejected — no journal entry was created.';
    default:
      return 'Draft claim.';
  }
}

export function ClaimDetailDialog({ claim, open, onOpenChange, onReview }: Props) {
  const { activeRole, activeEntity } = useApp();
  const { data: accounts = [] } = useAccounts();
  const { data: profiles = [] } = useProfiles();
  const { data: projects = [] } = useProjects();
  const { data: journals } = useJournals();
  const markPaid = useMarkClaimPaid();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [claim?.id, open]);

  const receiptPath = claim?.receipt_path ?? null;
  const { data: receiptUrl, isLoading: receiptLoading } = useQuery({
    queryKey: ['receipt-url', receiptPath],
    queryFn: () => api.getReceiptUrl(receiptPath as string),
    enabled: open && Boolean(receiptPath),
  });

  if (!claim) return null;

  const submitter = profiles.find((p) => p.id === claim.submitted_by);
  const reviewer = claim.reviewed_by ? profiles.find((p) => p.id === claim.reviewed_by) : null;
  const project = projects.find((p) => p.id === claim.project_id);
  const expenseAccount = accounts.find((a) => a.id === claim.expense_account_id);
  const entry = journals?.entries.find((e) => e.id === claim.journal_entry_id);
  const entryLines = entry ? (journals?.lines ?? []).filter((l) => l.journal_entry_id === entry.id) : [];
  const baseCurrency = activeEntity?.base_currency ?? 'AED';
  const rate = claim.exchange_rate || 1;
  const previewLines = buildClaimJournalLines(claim, accounts);
  const accountLabel = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    return a ? `${a.code} · ${a.name}` : 'Account';
  };

  const canReview = Boolean(can(activeRole, 'review_claims')) && claim.status === 'submitted';
  const canPay = Boolean(can(activeRole, 'mark_claims_paid')) && claim.status === 'approved';
  const isImage =
    Boolean(receiptUrl) &&
    !imgFailed &&
    !receiptPath?.toLowerCase().endsWith('.pdf') &&
    (receiptUrl!.startsWith('data:image') || receiptUrl!.startsWith('http'));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0">
        <div className="border-b border-border p-6 pb-5">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <ClaimStatusBadge status={claim.status} />
              <span className="text-xs text-muted-foreground">Submitted {formatDate(claim.created_at)}</span>
            </div>
            <DialogTitle className="mt-1 text-lg">{claim.title}</DialogTitle>
            <DialogDescription>{statusCopy(claim.status)}</DialogDescription>
          </DialogHeader>
        </div>

        <div className="space-y-5 p-6 pt-0">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Gross</p>
              <p className="num mt-1 text-sm font-semibold text-foreground">{formatMoney(claim.gross_amount, claim.currency)}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">VAT</p>
              <p className="num mt-1 text-sm font-semibold text-foreground">{formatMoney(claim.vat_amount, claim.currency)}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Net expense</p>
              <p className="num mt-1 text-sm font-semibold text-foreground">
                {formatMoney(round2(claim.gross_amount - claim.vat_amount), claim.currency)}
              </p>
            </div>
            <div className="rounded-xl border border-primary/15 bg-accent/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">
                Base ({baseCurrency})
              </p>
              <p className="num mt-1 text-sm font-semibold text-teal-900">
                {formatMoney(round2(claim.gross_amount * rate), baseCurrency)}
              </p>
            </div>
          </div>

          <div className="grid gap-x-6 gap-y-3.5 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <UserRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Submitted by</p>
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <Avatar name={submitter?.full_name} size="sm" className="size-5 text-[8px]" />
                  {submitter?.full_name ?? 'Unknown'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Expense date</p>
                <p className="font-medium text-foreground">{formatDate(claim.expense_date)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ReceiptText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Merchant</p>
                <p className="font-medium text-foreground">{claim.merchant_name || '—'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <FolderKanban className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Project / campaign</p>
                <p className="font-medium text-foreground">{project?.name ?? 'Unassigned'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Expense account</p>
                <p className="font-medium text-foreground">
                  {expenseAccount ? `${expenseAccount.code} · ${expenseAccount.name}` : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <BookOpen className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Transaction currency</p>
                <p className="font-medium text-foreground">
                  {claim.currency}
                  {claim.currency !== baseCurrency ? ` · rate ${rate}` : ''}
                </p>
              </div>
            </div>
          </div>

          {claim.status === 'rejected' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
              <XCircle className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-medium">
                  Rejected{reviewer ? ` by ${reviewer.full_name}` : ''}
                  {claim.reviewed_at ? ` · ${formatDate(claim.reviewed_at)}` : ''}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
                  {claim.rejection_reason || 'No reason provided.'}
                </p>
              </div>
            </div>
          )}

          {(claim.status === 'approved' || claim.status === 'paid') && reviewer && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>
                {claim.status === 'paid' ? 'Settled' : 'Approved'} by {reviewer.full_name}
                {claim.reviewed_at ? ` on ${formatDate(claim.reviewed_at)}` : ''}
              </span>
            </div>
          )}

          {/* Receipt */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Paperclip className="size-3.5" /> Receipt
            </p>
            {!receiptPath ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-4 text-xs text-muted-foreground">
                <FileImage className="size-4" /> No receipt was attached to this claim.
              </div>
            ) : receiptLoading ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : isImage ? (
              <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptUrl as string}
                  alt={`Receipt for ${claim.title}`}
                  className="max-h-64 w-full object-contain"
                  onError={() => setImgFailed(true)}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-muted/30 px-4 py-3.5 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <FileImage className="size-4" />
                    <span className="break-all font-mono text-[11px]">{receiptPath}</span>
                  </span>
                  {receiptUrl && (
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Open file
                    </a>
                  )}
                </div>
                {!receiptUrl && (
                  <p className="mt-2 leading-relaxed">
                    The receipt file is stored in the private <code className="rounded bg-card px-1">receipts</code>{' '}
                    bucket. A signed URL is generated on demand in connected Supabase mode; seeded demo claims have no
                    binary file. Newly uploaded demo receipts preview here.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Ledger effect */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <BookOpen className="size-3.5" /> Ledger effect
            </p>
            {entry ? (
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5">
                  <div>
                    <p className="font-mono text-xs font-semibold text-foreground">{entry.entry_number}</p>
                    <p className="text-[11px] text-muted-foreground">{entry.description}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground">{formatDate(entry.entry_date)}</span>
                </div>
                <table className="w-full text-xs">
                  <tbody>
                    {entryLines.map((l) => (
                      <tr key={l.id} className="border-b border-border/60 last:border-0">
                        <td className="px-3.5 py-2 text-foreground">{accountLabel(l.account_id)}</td>
                        <td className="num px-3.5 py-2 text-right text-muted-foreground">
                          {l.debit_base > 0 ? `Dr ${formatMoney(l.debit_base, baseCurrency)}` : ''}
                        </td>
                        <td className="num px-3.5 py-2 text-right text-muted-foreground">
                          {l.credit_base > 0 ? `Cr ${formatMoney(l.credit_base, baseCurrency)}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : claim.status === 'submitted' ? (
              <div className="overflow-hidden rounded-xl border border-dashed border-border">
                <p className="border-b border-border bg-muted/30 px-3.5 py-2 text-[11px] font-medium text-muted-foreground">
                  Preview — will post automatically on approval
                </p>
                <table className="w-full text-xs">
                  <tbody>
                    {previewLines.map((l, i) => (
                      <tr key={i} className="border-b border-border/60 last:border-0">
                        <td className="px-3.5 py-2 text-foreground">{accountLabel(l.account_id)}</td>
                        <td className="num px-3.5 py-2 text-right text-muted-foreground">
                          {l.debit_amount > 0 ? `Dr ${formatMoney(round2(l.debit_amount * rate), baseCurrency)}` : ''}
                        </td>
                        <td className="num px-3.5 py-2 text-right text-muted-foreground">
                          {l.credit_amount > 0 ? `Cr ${formatMoney(round2(l.credit_amount * rate), baseCurrency)}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-4 text-xs text-muted-foreground">
                No journal entry is linked to this claim.
              </div>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Claim ID <span className="font-mono">{claim.id}</span> · Created {formatDateTime(claim.created_at)}
          </p>
        </div>

        <Separator />

        <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canPay && (
            <Button
              variant="success"
              disabled={markPaid.isPending}
              onClick={() => markPaid.mutate(claim.id)}
            >
              {markPaid.isPending && <Loader2 className="size-4 animate-spin" />}
              Mark as paid
            </Button>
          )}
          {canReview && onReview && (
            <>
              <Button variant="outline" className="text-rose-700 hover:bg-rose-50" onClick={() => onReview(claim, 'reject')}>
                <XCircle className="size-4" /> Reject
              </Button>
              <Button variant="success" onClick={() => onReview(claim, 'approve')}>
                <CheckCircle2 className="size-4" /> Approve &amp; post
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
