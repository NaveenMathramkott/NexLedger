'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import {
  buildClaimJournalLines,
  formatMoney,
  round2,
  type ExpenseClaim,
} from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useAccounts, useProfiles } from '@/lib/queries';
import { useApproveClaim, useRejectClaim } from '@/hooks/use-claim-actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';

interface Props {
  claim: ExpenseClaim | null;
  decision: 'approve' | 'reject';
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ClaimReviewDialog({ claim, decision, open, onOpenChange }: Props) {
  const { activeEntity } = useApp();
  const { data: accounts = [] } = useAccounts();
  const { data: profiles = [] } = useProfiles();
  const approve = useApproveClaim();
  const reject = useRejectClaim();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setReasonError('');
    }
  }, [open, claim?.id, decision]);

  if (!claim) return null;
  const currency = activeEntity?.base_currency ?? 'AED';
  const submitter = profiles.find((p) => p.id === claim.submitted_by);
  const rate = claim.exchange_rate || 1;
  const lines = buildClaimJournalLines(claim, accounts);
  const accountName = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    return a ? `${a.code} · ${a.name}` : 'Account';
  };
  const isApprove = decision === 'approve';
  const busy = approve.isPending || reject.isPending;

  const handleApprove = () => {
    approve.mutate(claim.id, { onSuccess: () => onOpenChange(false) });
  };

  const handleReject = () => {
    if (reason.trim().length < 4) {
      setReasonError('Please give the submitter a clear reason (min 4 characters).');
      return;
    }
    reject.mutate(
      { claimId: claim.id, reason },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isApprove ? (
              <CheckCircle2 className="size-4.5 text-emerald-600" />
            ) : (
              <XCircle className="size-4.5 text-rose-600" />
            )}
            {isApprove ? 'Approve expense claim' : 'Reject expense claim'}
          </DialogTitle>
          <DialogDescription>
            {isApprove
              ? 'Approving automatically posts a balanced double-entry journal and notifies the submitter.'
              : 'The claim will be returned to the submitter with your reason. No ledger entry will be created.'}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-foreground">{claim.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {submitter?.full_name ?? 'Staff'} · {claim.merchant_name ?? 'No merchant'} · {claim.expense_date}
              </p>
            </div>
            <div className="text-right">
              <p className="num text-base font-semibold text-foreground">
                {formatMoney(claim.gross_amount, claim.currency)}
              </p>
              <p className="text-[11px] text-muted-foreground">Gross incl. VAT</p>
            </div>
          </div>
        </div>

        {isApprove ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" /> Automatic ledger posting preview
            </div>
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Account</th>
                    <th className="px-3 py-2 text-right font-semibold">Debit</th>
                    <th className="px-3 py-2 text-right font-semibold">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i} className="border-t border-border/70">
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-foreground">{accountName(l.account_id)}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{l.description}</p>
                      </td>
                      <td className="num px-3 py-2.5 text-right tabular-nums text-foreground">
                        {l.debit_amount > 0 ? formatMoney(round2(l.debit_amount * rate), currency) : '—'}
                      </td>
                      <td className="num px-3 py-2.5 text-right tabular-nums text-foreground">
                        {l.credit_amount > 0 ? formatMoney(round2(l.credit_amount * rate), currency) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border bg-muted/40 font-semibold">
                  <tr>
                    <td className="px-3 py-2 text-foreground">Total ({currency} base)</td>
                    <td className="num px-3 py-2 text-right text-foreground">
                      {formatMoney(round2(claim.gross_amount * rate), currency)}
                    </td>
                    <td className="num px-3 py-2 text-right text-foreground">
                      {formatMoney(round2(claim.gross_amount * rate), currency)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Journal number will be generated automatically as{' '}
              <code className="rounded bg-muted px-1 py-0.5">EXP-YYYYMMDD-XXXXXX</code> and linked back to this claim.
              An immutable audit log record is written for both the claim and the journal entry.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="rejection-reason">Reason for rejection *</Label>
            <Textarea
              id="rejection-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError('');
              }}
              placeholder="e.g. Receipt is unreadable. Please resubmit a clear photo showing the merchant and amount."
              rows={4}
            />
            {reasonError && <p className="text-xs text-destructive">{reasonError}</p>}
          </div>
        )}

        <Separator />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          {isApprove ? (
            <Button variant="success" onClick={handleApprove} disabled={busy}>
              {approve.isPending && <Loader2 className="size-4 animate-spin" />}
              Approve &amp; post to ledger
            </Button>
          ) : (
            <Button variant="destructive" onClick={handleReject} disabled={busy}>
              {reject.isPending && <Loader2 className="size-4 animate-spin" />}
              Reject claim
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
