'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Database, FlaskConical, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, DEMO_MODE } from '@/lib/api';
import { DEMO_ACCOUNTS } from '@/lib/api/demo';
import { useApp } from '@/lib/app-context';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export function DemoSwitcher() {
  const { auth, refreshAuth } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!DEMO_MODE || !auth) return null;

  const me = DEMO_ACCOUNTS.find((a) => a.email === auth.profile.email);

  const handleWipe = async () => {
    if (busy || !api.resetDemo) return;
    const ok = window.confirm(
      'Wipe the browser sandbox? Every entity, account, journal, claim, project and shift you created here (localStorage) will be deleted and you will be signed out. Your Supabase project (if any) is not touched.',
    );
    if (!ok) return;
    setBusy(true);
    try {
      await api.resetDemo();
      await refreshAuth();
      toast.success('Sandbox wiped — starting again from an empty workspace');
      router.replace('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to wipe the sandbox');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={busy}
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 shadow-xs outline-none transition-colors hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-amber-400/50 disabled:opacity-60"
        >
          <FlaskConical className="size-3.5" />
          <span className="hidden sm:inline">Demo Sandbox</span>
          <span className="sm:hidden">Demo</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[320px]">
        <DropdownMenuLabel className="flex items-center gap-2">
          <FlaskConical className="size-3.5" /> Browser sandbox · nothing pre-seeded
        </DropdownMenuLabel>
        <DropdownMenuItem disabled className="items-start gap-2.5 py-2.5 opacity-100">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[10px] font-bold uppercase text-white">
            {auth.profile.full_name
              .split(' ')
              .map((p) => p[0])
              .join('')}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">{auth.profile.full_name}</span>
              <Check className="size-3.5 text-primary" />
            </span>
            <span className="block text-[11px] font-medium text-teal-700">{me?.roleLabel ?? 'Owner'}</span>
            <span className="block text-[11px] leading-snug text-muted-foreground">{auth.profile.email}</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="flex items-start gap-2 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <Database className="mt-0.5 size-3 shrink-0" />
          <span>
            Everything you create here is saved only in this browser&apos;s{' '}
            <code className="rounded bg-muted px-1">localStorage</code>. Dummy data lives in Supabase — see{' '}
            <code className="rounded bg-muted px-1">packages/database/supabase/seed.sql</code>.
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={busy}
          onSelect={(e) => {
            e.preventDefault();
            void handleWipe();
          }}
          className={cn('gap-2 text-rose-700 focus:bg-rose-50 focus:text-rose-800')}
        >
          <Trash2 className="size-3.5" /> Wipe sandbox data &amp; sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
