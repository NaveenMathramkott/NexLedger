import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import type {
  AuthContext,
  CreateEntityInput,
  Entity,
  EntityRole,
  MembershipContext,
} from '@nexledger/shared';
import { api } from '../lib/api';
import { getSupabase } from '../lib/supabase';

interface AppContextValue {
  loading: boolean;
  auth: AuthContext | null;
  activeEntityId: string | null;
  activeEntity: Entity | null;
  activeRole: EntityRole | null;
  memberships: MembershipContext[];
  setActiveEntityId: (id: string) => void;
  refreshAuth: () => Promise<void>;
  createEntity: (input: CreateEntityInput) => Promise<string>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function activeEntityStorageKey(userId: string) {
  return `nexledger.activeEntity.${userId}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [auth, setAuth] = useState<AuthContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeEntityId, setActiveEntityIdState] = useState<string | null>(null);
  const authRef = useRef<AuthContext | null>(null);

  const applyAuth = useCallback(async (ctx: AuthContext | null, preferredId?: string | null) => {
    authRef.current = ctx;
    setAuth(ctx);
    if (!ctx) {
      setActiveEntityIdState(null);
      return;
    }
    let stored: string | null = null;
    try {
      stored = await AsyncStorage.getItem(activeEntityStorageKey(ctx.profile.id));
    } catch {
      /* ignore */
    }
    const has = (id?: string | null) => Boolean(id && ctx.memberships.some((m) => m.entity.id === id));
    const next = has(preferredId) ? preferredId : has(stored) ? stored : ctx.memberships[0]?.entity.id ?? null;
    setActiveEntityIdState(next ?? null);
    if (next) {
      try {
        await AsyncStorage.setItem(activeEntityStorageKey(ctx.profile.id), next);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const ctx = await api.getAuthContext();
      await applyAuth(ctx);
    } catch (err) {
      console.warn('Failed to load auth context', err);
      await applyAuth(null);
    } finally {
      setLoading(false);
    }
  }, [applyAuth]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  // Keep Supabase tokens fresh while the app is in the foreground.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') sb.auth.startAutoRefresh();
      else sb.auth.stopAutoRefresh();
    });
    return () => {
      sub.remove();
      sb.auth.stopAutoRefresh();
    };
  }, []);

  // React to sign-out / token refresh from Supabase.
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        qc.clear();
        void applyAuth(null);
      } else if (event === 'TOKEN_REFRESHED') {
        void refreshAuth();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [applyAuth, qc, refreshAuth]);

  const setActiveEntityId = useCallback(
    (id: string) => {
      const current = authRef.current;
      if (!current) return;
      if (!current.memberships.some((m) => m.entity.id === id)) return;
      setActiveEntityIdState(id);
      AsyncStorage.setItem(activeEntityStorageKey(current.profile.id), id).catch(() => undefined);
      void qc.invalidateQueries();
    },
    [qc],
  );

  const createEntity = useCallback(
    async (input: CreateEntityInput) => {
      const newId = await api.createEntity(input);
      const ctx = await api.getAuthContext();
      await applyAuth(ctx, newId);
      void qc.invalidateQueries();
      return newId;
    },
    [applyAuth, qc],
  );

  const signOut = useCallback(async () => {
    try {
      await api.signOut();
    } finally {
      await applyAuth(null);
      qc.clear();
    }
  }, [applyAuth, qc]);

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
      createEntity,
      signOut,
    };
  }, [activeEntityId, applyAuth, auth, createEntity, loading, refreshAuth, setActiveEntityId, signOut]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>.');
  return ctx;
}
