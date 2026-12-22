'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AuthContext, Entity, EntityRole, MembershipContext } from '@nexledger/shared';
import { api } from './api';
import { getSupabase } from './supabase/client';

interface AppContextValue {
  loading: boolean;
  auth: AuthContext | null;
  activeEntityId: string | null;
  activeEntity: Entity | null;
  activeRole: EntityRole | null;
  memberships: MembershipContext[];
  setActiveEntityId: (id: string) => void;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function activeEntityStorageKey(userId: string) {
  return `nexledger.activeEntity.${userId}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [auth, setAuth] = useState<AuthContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeEntityId, setActiveEntityIdState] = useState<string | null>(null);

  const applyAuth = useCallback((ctx: AuthContext | null) => {
    setAuth(ctx);
    if (!ctx) {
      setActiveEntityIdState(null);
      return;
    }
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(activeEntityStorageKey(ctx.profile.id));
    } catch {
      /* ignore */
    }
    const valid = ctx.memberships.some((m) => m.entity.id === stored);
    const next = valid ? stored : ctx.memberships[0]?.entity.id ?? null;
    setActiveEntityIdState(next);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const ctx = await api.getAuthContext();
      applyAuth(ctx);
    } catch (err) {
      console.error('Failed to load auth context', err);
      applyAuth(null);
    } finally {
      setLoading(false);
    }
  }, [applyAuth]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  // Keep the session fresh when Supabase auth changes (token refresh, sign-out in another tab).
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        applyAuth(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void refreshAuth();
      }
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, [applyAuth, queryClient, refreshAuth]);

  const setActiveEntityId = useCallback(
    (id: string) => {
      if (!auth) return;
      if (!auth.memberships.some((m) => m.entity.id === id)) return;
      setActiveEntityIdState(id);
      try {
        window.localStorage.setItem(activeEntityStorageKey(auth.profile.id), id);
      } catch {
        /* ignore */
      }
      void queryClient.invalidateQueries();
    },
    [auth, queryClient],
  );

  const signOut = useCallback(async () => {
    try {
      await api.signOut();
    } finally {
      applyAuth(null);
      queryClient.clear();
    }
  }, [applyAuth, queryClient]);

  const value = useMemo<AppContextValue>(() => {
    const membership = auth?.memberships.find((m) => m.entity.id === activeEntityId) ?? null;
    return {
      loading,
      auth,
      activeEntityId,
      activeEntity: membership?.entity ?? null,
      activeRole: membership?.role ?? null,
      memberships: auth?.memberships ?? [],
      setActiveEntityId,
      refreshAuth,
      signOut,
    };
  }, [activeEntityId, auth, loading, refreshAuth, setActiveEntityId, signOut]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>.');
  return ctx;
}
