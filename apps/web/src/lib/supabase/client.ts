"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const forceDemo = process.env.NEXT_PUBLIC_FORCE_DEMO === "true";

console.log("data", url, anonKey, forceDemo);

export const hasSupabaseEnv = Boolean(url && anonKey);
export const isDemoMode = forceDemo || !hasSupabaseEnv;

let browserClient: SupabaseClient | null = null;

/** Returns a singleton Supabase browser client, or null when running in demo mode. */
export function getSupabase(): SupabaseClient | null {
  if (isDemoMode || !url || !anonKey) return null;
  if (!browserClient) {
    browserClient = createBrowserClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}
