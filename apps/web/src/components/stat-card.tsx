import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from './ui/skeleton';

type Tone = 'teal' | 'amber' | 'indigo' | 'rose' | 'sky' | 'slate';

const TONE_CLASSES: Record<Tone, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/10',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/10',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/10',
  slate: 'bg-slate-100 text-slate-700 ring-slate-600/10',
};

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  loading?: boolean;
  className?: string;
}

export function StatCard({ title, value, hint, icon: Icon, tone = 'teal', loading, className }: StatCardProps) {
  return (
    <div className={cn('rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(15,27,45,0.04)]', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-muted-foreground">{title}</p>
          {loading ? (
            <Skeleton className="h-8 w-28" />
          ) : (
            <p className="num truncate text-[22px] font-semibold leading-tight tracking-tight text-foreground">{value}</p>
          )}
          {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
        </div>
        {Icon && (
          <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg ring-1', TONE_CLASSES[tone])}>
            <Icon className="size-[18px]" />
          </div>
        )}
      </div>
    </div>
  );
}
