'use client';

import { isDemoMode } from '../supabase/client';
import { demoBackend } from './demo';
import { supabaseBackend } from './supabase';
import type { Backend } from './types';

/**
 * The app talks to a single backend facade. With no Supabase env vars it runs
 * entirely against the seeded in-browser Demo Sandbox; with env vars it uses
 * Supabase Auth, Postgres RLS, RPCs, Storage and Realtime.
 */
export const api: Backend = isDemoMode ? demoBackend : supabaseBackend;
export const DEMO_MODE = isDemoMode;
export * from './types';
