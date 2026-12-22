/** Currency helpers — all monetary math is done on rounded 2dp values. */

export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function round6(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 1_000_000) / 1_000_000;
}

export interface CurrencyOption {
  code: string;
  label: string;
  /** Units of this currency per 1 AED (indicative demo rates). */
  perAed: number;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'AED', label: 'UAE Dirham', perAed: 1 },
  { code: 'USD', label: 'US Dollar', perAed: 0.2723 },
  { code: 'EUR', label: 'Euro', perAed: 0.2508 },
  { code: 'GBP', label: 'British Pound', perAed: 0.2137 },
  { code: 'SAR', label: 'Saudi Riyal', perAed: 1.0208 },
  { code: 'INR', label: 'Indian Rupee', perAed: 22.84 },
];

/** Indicative exchange rate: 1 unit of `from` -> units of base currency. */
export function indicativeRate(from: string, base: string): number {
  if (from === base) return 1;
  const f = CURRENCIES.find((c) => c.code === from);
  const b = CURRENCIES.find((c) => c.code === base);
  if (!f || !b) return 1;
  // perAed = units per 1 AED  =>  1 from = (1 / f.perAed) AED = b.perAed / f.perAed base
  return round6(b.perAed / f.perAed);
}

export function formatMoney(
  amount: number | string | null | undefined,
  currency = 'AED',
  opts: { compact?: boolean; showCurrency?: boolean; signed?: boolean } = {},
): string {
  const value = Number(amount ?? 0);
  const { compact = false, showCurrency = true, signed = false } = opts;
  const sign = value < 0 ? '-' : signed && value > 0 ? '+' : '';
  const abs = Math.abs(value);
  const formatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 1 : 2,
    notation: compact ? 'compact' : 'standard',
  });
  const body = `${sign}${formatter.format(abs)}`;
  return showCurrency ? `${sign}${currency} ${formatter.format(abs)}`.replace(`${sign}${sign}`, sign) : body;
}

export function formatRate(rate: number): string {
  return Number(rate).toFixed(6).replace(/0+$/, '').replace(/\.$/, '.0');
}
