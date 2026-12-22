'use client';

import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import { ROLE_LABELS } from '@nexledger/shared';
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

export function EntitySwitcher({ compact = false }: { compact?: boolean }) {
  const { activeEntity, memberships, setActiveEntityId, activeRole } = useApp();

  if (!activeEntity) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'group flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-left shadow-xs outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50',
            compact ? 'w-auto' : 'min-w-[240px] max-w-[300px]',
          )}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
            <Building2 className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-foreground">{activeEntity.name}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground">
                {activeEntity.base_currency}
              </span>
            </span>
            {!compact && (
              <span className="block truncate text-[11px] text-muted-foreground">
                {activeRole ? ROLE_LABELS[activeRole] : 'Member'} · Switch entity
              </span>
            )}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[290px]">
        <DropdownMenuLabel>Your entities</DropdownMenuLabel>
        {memberships.map((m) => {
          const selected = m.entity.id === activeEntity.id;
          return (
            <DropdownMenuItem
              key={m.entity.id}
              onSelect={() => setActiveEntityId(m.entity.id)}
              className="items-start gap-3 py-2.5"
            >
              <span
                className={cn(
                  'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold',
                  selected ? 'bg-teal-600 text-white' : 'bg-muted text-muted-foreground',
                )}
              >
                {m.entity.base_currency}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{m.entity.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {ROLE_LABELS[m.role]}
                  {m.entity.trn_number ? ` · TRN ${m.entity.trn_number}` : ''}
                </span>
              </span>
              {selected && <Check className="mt-1 size-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <div className="px-2.5 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
          Each entity keeps its own chart of accounts, ledger, VAT position and team.
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
