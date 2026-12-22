'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DEMO_MODE } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { getSupabase } from '@/lib/supabase/client';

/**
 * Subscribes to Supabase Realtime changes on the operational tables and
 * invalidates React Query caches so web + mobile clients stay in sync.
 */
export function useRealtimeSync() {
  const qc = useQueryClient();
  const { auth } = useApp();

  useEffect(() => {
    if (DEMO_MODE || !auth) return;
    const sb = getSupabase();
    if (!sb) return;

    const channel = sb
      .channel('nexledger-operational-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_claims' }, () => {
        void qc.invalidateQueries();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workforce_shifts' }, () => {
        void qc.invalidateQueries();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'journal_entries' }, () => {
        void qc.invalidateQueries();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [auth, qc]);
}
