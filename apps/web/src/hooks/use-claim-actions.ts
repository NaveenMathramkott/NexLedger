'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useInvalidateAll } from '@/lib/queries';

export function useApproveClaim() {
  const { activeEntityId, auth } = useApp();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (claimId: string) => api.approveClaim(activeEntityId as string, claimId, auth!.profile.id),
    onSuccess: () => {
      toast.success('Claim approved & posted to the General Ledger', {
        description: 'Dr Expense + Dr Input VAT / Cr Staff Reimbursements Payable',
      });
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to approve claim'),
  });
}

export function useRejectClaim() {
  const { activeEntityId, auth } = useApp();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ claimId, reason }: { claimId: string; reason: string }) =>
      api.rejectClaim(activeEntityId as string, claimId, auth!.profile.id, reason),
    onSuccess: () => {
      toast.success('Claim rejected', { description: 'The submitter can see the reason in their claims list.' });
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to reject claim'),
  });
}

export function useMarkClaimPaid() {
  const { activeEntityId } = useApp();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (claimId: string) => api.markClaimPaid(activeEntityId as string, claimId),
    onSuccess: () => {
      toast.success('Claim marked as paid', { description: 'Staff reimbursement settled.' });
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to mark claim as paid'),
  });
}
