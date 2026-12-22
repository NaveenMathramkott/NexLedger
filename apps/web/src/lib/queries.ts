'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useApp } from './app-context';

/** Convenience wrapper: runs a backend query scoped to the active entity. */
export function useEntityQuery<T>(key: string, fetcher: (entityId: string) => Promise<T>) {
  const { activeEntityId } = useApp();
  return useQuery({
    queryKey: [key, activeEntityId],
    queryFn: () => fetcher(activeEntityId as string),
    enabled: Boolean(activeEntityId),
  });
}

export function useProfiles() {
  const { auth } = useApp();
  return useQuery({
    queryKey: ['profiles'],
    queryFn: () => api.listProfiles(),
    enabled: Boolean(auth),
  });
}

export const useAccounts = () => useEntityQuery('accounts', (id) => api.listAccounts(id));
export const useJournals = () => useEntityQuery('journals', (id) => api.listJournals(id));
export const useClaims = () => useEntityQuery('claims', (id) => api.listClaims(id));
export const useProjects = () => useEntityQuery('projects', (id) => api.listProjects(id));
export const useShifts = () => useEntityQuery('shifts', (id) => api.listShifts(id));
export const useAuditLogs = () => useEntityQuery('audit-logs', (id) => api.listAuditLogs(id));
export const useMembers = () => useEntityQuery('members', (id) => api.listMembers(id));
export const useTrialBalance = () => useEntityQuery('trial-balance', (id) => api.getTrialBalance(id));
export const useProfitAndLoss = () => useEntityQuery('profit-and-loss', (id) => api.getProfitAndLoss(id));
export const useVatSummary = () => useEntityQuery('vat-summary', (id) => api.getVatSummary(id));

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}
