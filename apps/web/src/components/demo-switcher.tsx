'use client';

import { useState } from 'react';
import { Check, FlaskConical, RefreshCw, UserRoundCog } from 'lucide-react';
import { toast } from 'sonner';
import { DEMO_MODE } from '@/lib/api';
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
  const { auth, switchDemoUser } = useApp();
  const [busy, setBusy] = useState(false);

  if (!DEMO_MODE || !auth) return null;

  const handleSwitch = async (userId: string) => {
    if (userId === auth.profile.id || busy) return;
    setBusy(true);
    try {
      await switchDemoUser(userId);
      const target = DEMO_ACCOUNTS.find((a) => a.userId === userId);
      toast.success(`Now viewing as ${target?.name ?? 'demo user'}`, {
        description: target ? `${target.roleLabel} · ${target.entityName}` : undefined,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to switch demo persona');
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
      <DropdownMenuContent align="end" className="w-[310px]">
        <DropdownMenuLabel className="flex items-center gap-2">
          <UserRoundCog className="size-3.5" /> Switch persona
        </DropdownMenuLabel>
        {DEMO_ACCOUNTS.map((a) => {
          const selected = a.userId === auth.profile.id;
          return (
            <DropdownMenuItem
              key={a.userId}
              onSelect={(e) => {
                e.preventDefault();
                void handleSwitch(a.userId);
              }}
              className="items-start gap-2.5 py-2.5"
            >
              <span
                className={cn(
                  'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold uppercase',
                  selected ? 'bg-teal-600 text-white' : 'bg-muted text-muted-foreground',
                )}
              >
                {a.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{a.name}</span>
                  {selected && <Check className="size-3.5 text-primary" />}
                </span>
                <span className="block text-[11px] font-medium text-teal-700">{a.roleLabel}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">{a.tagline}</span>
              </span>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <div className="flex items-start gap-2 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <RefreshCw className="mt-0.5 size-3 shrink-0" />
          <span>
            Demo data lives in your browser. Reset it any time from <strong className="font-medium text-foreground">Settings</strong>.
          </span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
