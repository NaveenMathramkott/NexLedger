import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useApp } from '../context/AppContext';

/** Runs a query scoped to the currently active entity. */
export function useEntityQuery<T>(
  key: string,
  fetcher: (entityId: string) => Promise<T>,
  opts: { enabled?: boolean } = {},
) {
  const { activeEntityId, auth } = useApp();
  return useQuery({
    queryKey: [key, activeEntityId],
    queryFn: () => fetcher(activeEntityId as string),
    enabled: Boolean(activeEntityId) && Boolean(auth) && (opts.enabled ?? true),
    staleTime: 20_000,
    retry: 1,
  });
}

export function useProfiles() {
  const { auth } = useApp();
  return useQuery({
    queryKey: ['profiles'],
    queryFn: () => api.listProfiles(),
    enabled: Boolean(auth),
    staleTime: 60_000,
    retry: 1,
  });
}

export const useAccounts = (enabled = true) => useEntityQuery('accounts', (id) => api.listAccounts(id), { enabled });
export const useJournals = (enabled = true) => useEntityQuery('journals', (id) => api.listJournals(id), { enabled });
export const useClaims = (enabled = true) => useEntityQuery('claims', (id) => api.listClaims(id), { enabled });
export const useProjects = (enabled = true) => useEntityQuery('projects', (id) => api.listProjects(id), { enabled });
export const useShifts = (enabled = true) => useEntityQuery('shifts', (id) => api.listShifts(id), { enabled });
export const useAuditLogs = (enabled = true) =>
  useEntityQuery('audit-logs', (id) => api.listAuditLogs(id), { enabled });
export const useMembers = (enabled = true) => useEntityQuery('members', (id) => api.listMembers(id), { enabled });
export const useTrialBalance = (enabled = true) =>
  useEntityQuery('trial-balance', (id) => api.getTrialBalance(id), { enabled });
export const useProfitAndLoss = (enabled = true) =>
  useEntityQuery('profit-and-loss', (id) => api.getProfitAndLoss(id), { enabled });
export const useVatSummary = (enabled = true) =>
  useEntityQuery('vat-summary', (id) => api.getVatSummary(id), { enabled });

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useInvalidate(keys: string[]) {
  const qc = useQueryClient();
  return () => {
    for (const key of keys) void qc.invalidateQueries({ queryKey: [key] });
  };
}
