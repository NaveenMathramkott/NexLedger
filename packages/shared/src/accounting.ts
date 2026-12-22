import { round2 } from './currency';
import type {
  Account,
  AccountType,
  BalanceSheet,
  BalanceSheetLine,
  JournalEntry,
  JournalLine,
  JournalLineInput,
  ProfitAndLossRow,
  TrialBalanceRow,
  VatSummaryRow,
} from './types';

/* --------------------------- Default Chart of Accounts -------------------------- */

export interface DefaultAccountTemplate {
  code: string;
  name: string;
  type: AccountType;
  system_tag: string | null;
}

/** Standard UAE chart of accounts seeded by create_entity_with_default_coa(). */
export const DEFAULT_COA: DefaultAccountTemplate[] = [
  { code: '1010', name: 'Main Operating Bank Account', type: 'asset', system_tag: 'CASH' },
  { code: '1020', name: 'Accounts Receivable', type: 'asset', system_tag: 'AR' },
  { code: '1050', name: 'Input VAT Recoverable (5%)', type: 'asset', system_tag: 'INPUT_VAT' },
  { code: '2010', name: 'Staff Reimbursements Payable', type: 'liability', system_tag: 'STAFF_PAYABLE' },
  { code: '2020', name: 'Accounts Payable', type: 'liability', system_tag: 'AP' },
  { code: '2050', name: 'Output VAT Payable (5%)', type: 'liability', system_tag: 'OUTPUT_VAT' },
  { code: '3010', name: 'Owner Equity / Retained Earnings', type: 'equity', system_tag: 'EQUITY' },
  { code: '4010', name: 'Client Campaign & Project Revenue', type: 'revenue', system_tag: 'REVENUE' },
  { code: '5010', name: 'Field Staff Wages & Promoter Fees', type: 'expense', system_tag: 'WAGES_EXPENSE' },
  { code: '5020', name: 'Travel, Fuel & Transport Expense', type: 'expense', system_tag: 'TRAVEL_EXPENSE' },
  { code: '5030', name: 'Event Supplies & Activation Materials', type: 'expense', system_tag: 'SUPPLIES_EXPENSE' },
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  asset: 'Assets',
  liability: 'Liabilities',
  equity: 'Equity',
  revenue: 'Revenue',
  expense: 'Expenses',
};

export const ACCOUNT_TYPE_ORDER: AccountType[] = ['asset', 'liability', 'equity', 'revenue', 'expense'];

/* ------------------------------ Entry numbering ------------------------------ */

export function makeEntryNumber(prefix: string, dateStr: string, randomHex: string): string {
  const compact = (dateStr || new Date().toISOString().slice(0, 10)).replace(/-/g, '').slice(0, 8);
  const suffix = randomHex.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || '000000';
  return `${prefix}-${compact}-${suffix}`;
}

/* ------------------------------ Journal validation ----------------------------- */

export interface BalanceCheck {
  totalDebit: number;
  totalCredit: number;
  totalDebitBase: number;
  totalCreditBase: number;
  balanced: boolean;
  error?: string;
}

export function validateJournalLines(lines: JournalLineInput[], exchangeRate: number): BalanceCheck {
  const rate = Number(exchangeRate) > 0 ? Number(exchangeRate) : 1;
  let totalDebit = 0;
  let totalCredit = 0;
  for (const l of lines) {
    totalDebit += Number(l.debit_amount) || 0;
    totalCredit += Number(l.credit_amount) || 0;
  }
  totalDebit = round2(totalDebit);
  totalCredit = round2(totalCredit);
  const totalDebitBase = round2(
    lines.reduce((sum, l) => sum + round2((Number(l.debit_amount) || 0) * rate), 0),
  );
  const totalCreditBase = round2(
    lines.reduce((sum, l) => sum + round2((Number(l.credit_amount) || 0) * rate), 0),
  );
  let error: string | undefined;
  if (lines.length < 2) error = 'A double-entry journal must contain at least 2 lines.';
  else if (
    lines.some(
      (l) =>
        !l.account_id ||
        Number(l.debit_amount) < 0 ||
        Number(l.credit_amount) < 0 ||
        (Number(l.debit_amount) > 0) === (Number(l.credit_amount) > 0),
    )
  ) {
    error = 'Each line needs an account and either a debit or a credit amount (not both).';
  } else if (totalDebitBase !== totalCreditBase || totalDebitBase <= 0) {
    error = `Unbalanced Journal Entry: Total Debits (${totalDebitBase.toFixed(2)}) ≠ Total Credits (${totalCreditBase.toFixed(2)}).`;
  }
  return { totalDebit, totalCredit, totalDebitBase, totalCreditBase, balanced: !error, error };
}

/* --------------------------- Claim -> journal lines --------------------------- */

export interface ClaimLike {
  expense_account_id: string;
  title: string;
  gross_amount: number;
  vat_amount: number;
  currency: string;
  exchange_rate: number;
}

/**
 * Mirrors the auto_post_approved_expense() trigger:
 *   Dr Net Expense Account        net
 *   Dr Input VAT Recoverable      vat   (if vat > 0)
 *   Cr Staff Reimbursements Payable gross
 */
export function buildClaimJournalLines(claim: ClaimLike, accounts: Account[]): JournalLineInput[] {
  const inputVat = accounts.find((a) => a.system_tag === 'INPUT_VAT');
  const staffPayable = accounts.find((a) => a.system_tag === 'STAFF_PAYABLE');
  const gross = round2(claim.gross_amount);
  const vat = round2(Math.min(claim.vat_amount, claim.gross_amount));
  const net = round2(gross - vat);
  const lines: JournalLineInput[] = [
    {
      account_id: claim.expense_account_id,
      description: claim.title,
      debit_amount: net,
      credit_amount: 0,
      vat_amount: 0,
    },
  ];
  if (vat > 0 && inputVat) {
    lines.push({
      account_id: inputVat.id,
      description: `Input VAT on ${claim.title}`,
      debit_amount: vat,
      credit_amount: 0,
      vat_amount: vat,
    });
  }
  if (staffPayable) {
    lines.push({
      account_id: staffPayable.id,
      description: `Payable to staff for ${claim.title}`,
      debit_amount: 0,
      credit_amount: vat > 0 && inputVat ? gross : net,
      vat_amount: 0,
    });
  }
  return lines;
}

/* --------------------------------- Helpers --------------------------------- */

export function monthStart(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr.slice(0, 7) + '-01';
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

export function monthLabel(monthIso: string): string {
  const [y, m] = monthIso.split('-').map(Number);
  if (!y || !m) return monthIso;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/* ------------------------------ Trial balance ------------------------------ */

export function computeTrialBalance(
  accounts: Account[],
  entries: JournalEntry[],
  lines: JournalLine[],
  entityId: string,
): TrialBalanceRow[] {
  const posted = new Map(
    entries.filter((e) => e.entity_id === entityId && e.status === 'posted').map((e) => [e.id, e]),
  );
  const agg = new Map<string, { debit: number; credit: number }>();
  for (const l of lines) {
    if (l.entity_id !== entityId || !posted.has(l.journal_entry_id)) continue;
    const cur = agg.get(l.account_id) ?? { debit: 0, credit: 0 };
    cur.debit += Number(l.debit_base) || 0;
    cur.credit += Number(l.credit_base) || 0;
    agg.set(l.account_id, cur);
  }
  return accounts
    .filter((a) => a.entity_id === entityId)
    .map((a) => {
      const { debit, credit } = agg.get(a.id) ?? { debit: 0, credit: 0 };
      const total_debit = round2(debit);
      const total_credit = round2(credit);
      return {
        entity_id: entityId,
        account_id: a.id,
        code: a.code,
        account_name: a.name,
        account_type: a.type,
        total_debit,
        total_credit,
        net_balance: round2(total_debit - total_credit),
      } satisfies TrialBalanceRow;
    })
    .sort((a, b) => a.code.localeCompare(b.code));
}

/* --------------------------------- P&L --------------------------------- */

export function computeProfitAndLoss(
  accounts: Account[],
  entries: JournalEntry[],
  lines: JournalLine[],
  entityId: string,
): ProfitAndLossRow[] {
  const posted = new Map(
    entries.filter((e) => e.entity_id === entityId && e.status === 'posted').map((e) => [e.id, e]),
  );
  const accountMap = new Map(accounts.filter((a) => a.entity_id === entityId).map((a) => [a.id, a]));
  const buckets = new Map<string, ProfitAndLossRow>();
  for (const l of lines) {
    if (l.entity_id !== entityId) continue;
    const entry = posted.get(l.journal_entry_id);
    if (!entry) continue;
    const acct = accountMap.get(l.account_id);
    if (!acct || (acct.type !== 'revenue' && acct.type !== 'expense')) continue;
    const period = monthStart(entry.entry_date);
    const key = `${period}|${acct.code}`;
    const amount =
      acct.type === 'revenue'
        ? (Number(l.credit_base) || 0) - (Number(l.debit_base) || 0)
        : (Number(l.debit_base) || 0) - (Number(l.credit_base) || 0);
    const existing = buckets.get(key);
    if (existing) existing.amount_base = round2(existing.amount_base + amount);
    else
      buckets.set(key, {
        entity_id: entityId,
        period_month: period,
        category: acct.type,
        code: acct.code,
        account_name: acct.name,
        amount_base: round2(amount),
      });
  }
  return [...buckets.values()].sort(
    (a, b) => b.period_month.localeCompare(a.period_month) || a.code.localeCompare(b.code),
  );
}

/* --------------------------------- VAT --------------------------------- */

export function computeVatSummary(
  accounts: Account[],
  entries: JournalEntry[],
  lines: JournalLine[],
  entityId: string,
): VatSummaryRow[] {
  const posted = new Map(
    entries.filter((e) => e.entity_id === entityId && e.status === 'posted').map((e) => [e.id, e]),
  );
  const accountMap = new Map(
    accounts.filter((a) => a.entity_id === entityId).map((a) => [a.id, a]),
  );
  const buckets = new Map<string, { output: number; input: number }>();
  for (const l of lines) {
    if (l.entity_id !== entityId) continue;
    const entry = posted.get(l.journal_entry_id);
    if (!entry) continue;
    const acct = accountMap.get(l.account_id);
    if (!acct) continue;
    if (acct.system_tag !== 'OUTPUT_VAT' && acct.system_tag !== 'INPUT_VAT') continue;
    const period = monthStart(entry.entry_date);
    const cur = buckets.get(period) ?? { output: 0, input: 0 };
    if (acct.system_tag === 'OUTPUT_VAT') cur.output += (Number(l.credit_base) || 0) - (Number(l.debit_base) || 0);
    else cur.input += (Number(l.debit_base) || 0) - (Number(l.credit_base) || 0);
    buckets.set(period, cur);
  }
  return [...buckets.entries()]
    .map(([period, v]) => ({
      entity_id: entityId,
      vat_period: period,
      output_vat_payable: round2(v.output),
      input_vat_recoverable: round2(v.input),
      net_vat_due: round2(v.output - v.input),
    }))
    .sort((a, b) => b.vat_period.localeCompare(a.vat_period));
}

/* ----------------------------- Balance sheet ----------------------------- */

export function computeBalanceSheet(trialBalance: TrialBalanceRow[]): BalanceSheet {
  const assets: BalanceSheetLine[] = [];
  const liabilities: BalanceSheetLine[] = [];
  const equity: BalanceSheetLine[] = [];
  let totalAssets = 0;
  let totalLiabilities = 0;
  let totalEquityAccounts = 0;
  let revenueNet = 0;
  let expenseNet = 0;

  for (const row of trialBalance) {
    const net = Number(row.net_balance) || 0;
    if (row.account_type === 'asset') {
      totalAssets += net;
      if (Math.abs(net) > 0.004) assets.push({ code: row.code, name: row.account_name, amount: round2(net) });
    } else if (row.account_type === 'liability') {
      const amt = round2(-net);
      totalLiabilities += amt;
      if (Math.abs(amt) > 0.004)
        liabilities.push({ code: row.code, name: row.account_name, amount: amt });
    } else if (row.account_type === 'equity') {
      const amt = round2(-net);
      totalEquityAccounts += amt;
      if (Math.abs(amt) > 0.004) equity.push({ code: row.code, name: row.account_name, amount: amt });
    } else if (row.account_type === 'revenue') {
      revenueNet += -net;
    } else if (row.account_type === 'expense') {
      expenseNet += net;
    }
  }

  const currentEarnings = round2(revenueNet - expenseNet);
  if (Math.abs(currentEarnings) > 0.004) {
    equity.push({ code: '—', name: 'Current Period Earnings', amount: currentEarnings });
  }
  totalAssets = round2(totalAssets);
  totalLiabilities = round2(totalLiabilities);
  const totalEquity = round2(totalEquityAccounts + currentEarnings);
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity);
  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquity,
    totalLiabilitiesAndEquity,
    currentEarnings,
    balanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
  };
}
