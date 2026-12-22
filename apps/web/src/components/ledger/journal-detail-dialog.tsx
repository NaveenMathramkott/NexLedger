'use client';

import {
  BookOpen,
  CalendarDays,
  Coins,
  FileText,
  Fingerprint,
  UserRound,
} from 'lucide-react';
import {
  formatMoney,
  formatRate,
  type Account,
  type JournalEntry,
  type JournalLine,
  type Profile,
} from '@nexledger/shared';
import { formatDate, formatDateTime } from '@/lib/utils';
import { JournalStatusBadge } from '@/components/ui/status-badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

interface Props {
  entry: JournalEntry | null;
  lines: JournalLine[];
  accounts: Account[];
  profiles: Profile[];
  baseCurrency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function referenceLabel(type?: string | null): string {
  switch (type) {
    case 'EXPENSE_CLAIM':
      return 'Auto-posted from approved expense claim';
    case 'SALES_INVOICE':
      return 'Client invoice';
    case 'PAYROLL':
      return 'Payroll';
    case 'CAPITAL':
      return 'Owner capital';
    case 'MANUAL':
      return 'Manual journal entry';
    default:
      return type || 'Manual journal entry';
  }
}

export function JournalDetailDialog({ entry, lines, accounts, profiles, baseCurrency, open, onOpenChange }: Props) {
  if (!entry) return null;

  const entryLines = lines.filter((l) => l.journal_entry_id === entry.id);
  const accountLabel = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    return a ? `${a.code} · ${a.name}` : 'Unknown account';
  };
  const author = profiles.find((p) => p.id === entry.created_by);
  const totalDebit = entryLines.reduce((s, l) => s + l.debit_base, 0);
  const totalCredit = entryLines.reduce((s, l) => s + l.credit_base, 0);
  const foreign = entry.currency !== baseCurrency;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0">
        <div className="border-b border-border p-6 pb-5">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <JournalStatusBadge status={entry.status} />
              <span className="font-mono text-xs text-muted-foreground">{entry.entry_number}</span>
            </div>
            <DialogTitle className="mt-1 text-lg">{entry.description}</DialogTitle>
            <DialogDescription>{referenceLabel(entry.reference_type)}</DialogDescription>
          </DialogHeader>
        </div>

        <div className="space-y-5 p-6 pt-0">
          <div className="grid gap-x-6 gap-y-3.5 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Entry date</p>
                <p className="font-medium text-foreground">{formatDate(entry.entry_date)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <UserRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Posted by</p>
                <p className="font-medium text-foreground">{author?.full_name ?? 'System / trigger'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Coins className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-[11px] text-muted-foreground">Transaction currency</p>
                <p className="font-medium text-foreground">
                  {entry.currency}
                  {foreign ? ` · 1 ${entry.currency} = ${formatRate(entry.exchange_rate)} ${baseCurrency}` : ' · base currency'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Fingerprint className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground">Entry ID</p>
                <p className="truncate font-mono text-xs font-medium text-foreground">{entry.id}</p>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <BookOpen className="size-3.5" /> Journal lines
            </p>
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2 text-left font-semibold">Account &amp; narration</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Debit ({baseCurrency})</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Credit ({baseCurrency})</th>
                  </tr>
                </thead>
                <tbody>
                  {entryLines.map((l) => (
                    <tr key={l.id} className="border-t border-border/70">
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-foreground">{accountLabel(l.account_id)}</p>
                        {l.description && <p className="mt-0.5 text-[11px] text-muted-foreground">{l.description}</p>}
                      </td>
                      <td className="num px-3.5 py-2.5 text-right align-top text-foreground">
                        {l.debit_base > 0 ? formatMoney(l.debit_base, baseCurrency) : '—'}
                      </td>
                      <td className="num px-3.5 py-2.5 text-right align-top text-foreground">
                        {l.credit_base > 0 ? formatMoney(l.credit_base, baseCurrency) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border bg-muted/40 font-semibold">
                  <tr>
                    <td className="px-3.5 py-2 text-foreground">Totals</td>
                    <td className="num px-3.5 py-2 text-right text-foreground">{formatMoney(totalDebit, baseCurrency)}</td>
                    <td className="num px-3.5 py-2 text-right text-foreground">{formatMoney(totalCredit, baseCurrency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <FileText className="size-3.5" />
              {Math.abs(totalDebit - totalCredit) < 0.01
                ? 'Entry is balanced — debits equal credits.'
                : 'Warning: entry lines do not balance.'}
              {foreign && ' Line amounts shown converted to base currency using the entry exchange rate.'}
            </p>
          </div>

          <p className="text-[11px] text-muted-foreground">Created {formatDateTime(entry.created_at)}</p>
        </div>

        <Separator />

        <DialogFooter className="p-5">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
