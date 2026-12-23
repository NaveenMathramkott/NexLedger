import { formatMoney, round2 } from '@nexledger/shared';

export function formatDate(value?: string | null, withYear = true): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function formatDateLong(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDateLong(value)} · ${formatTime(value)}`;
}

export function formatTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function relativeTime(value?: string | null): string {
  if (!value) return '—';
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '—';
  const diff = Date.now() - t;
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 1) return 'just now';
  if (Math.abs(mins) < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (Math.abs(days) < 30) return `${days}d ago`;
  return formatDate(value, false);
}

export function initials(name?: string | null): string {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function toDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayInput(): string {
  return toDateInput(new Date());
}

export function daysAgoInput(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toDateInput(d);
}

export function timeFromDate(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Combines a YYYY-MM-DD date and HH:mm time into a local Date. */
export function combineDateTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function money(amount: number | string | null | undefined, currency = 'AED', compact = false): string {
  return formatMoney(amount ?? 0, currency, { compact });
}

export function claimBaseTotal(claim: { gross_amount: number; exchange_rate: number }): number {
  return round2(Number(claim.gross_amount) * Number(claim.exchange_rate));
}

export function firstName(name?: string | null): string {
  return name?.trim().split(/\s+/)[0] || 'there';
}

export function monthLabelShort(monthIso: string): string {
  const d = new Date(`${String(monthIso).slice(0, 7)}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(monthIso);
  return d.toLocaleDateString('en-GB', { month: 'short' });
}

export function monthLabelLong(monthIso: string): string {
  const d = new Date(`${String(monthIso).slice(0, 7)}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(monthIso);
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}
