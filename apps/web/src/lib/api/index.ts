'use client';

import { supabaseBackend } from './supabase';
import type { Backend } from './types';

/**
 * The app talks to Supabase only: Auth, Postgres RLS, RPCs, Storage and Realtime.
 */
export const api: Backend = supabaseBackend;
export * from './types';
