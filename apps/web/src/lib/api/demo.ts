'use client';

import {
  buildClaimJournalLines,
  can,
  computeProfitAndLoss,
  computeTrialBalance,
  computeVatSummary,
  DEFAULT_COA,
  makeEntryNumber,
  round2,
  validateJournalLines,
  type Account,
  type AuditLog,
  type AuthContext,
  type CreateAccountInput,
  type CreateEntityInput,
  type CreateProjectInput,
  type CreateShiftInput,
  type DefaultAccountTemplate,
  type Entity,
  type EntityMember,
  type EntityRole,
  type ExpenseClaim,
  type JournalEntry,
  type JournalLine,
  type PostJournalInput,
  type Profile,
  type Project,
  type ShiftStatus,
  type SubmitClaimInput,
  type WorkforceShift,
} from '@nexledger/shared';
import type { Backend, DemoAccountDescriptor, MemberWithProfile } from './types';

/* -------------------------------------------------------------------------- */
/*  Demo Sandbox — an in-browser implementation of the Supabase backend.       */
/*  Mirrors RLS/RBAC checks, the post_journal_entry RPC, the auto-posting      */
/*  trigger and the reporting views so the whole app works without a backend.  */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY = 'nexledger.demo.v3';
const VERSION = 3;

const IDS = {
  aisha: 'usr-aisha',
  omar: 'usr-omar',
  priya: 'usr-priya',
  daniel: 'usr-daniel',
  pulse: 'ent-pulse',
  consulting: 'ent-consulting',
  p1: 'prj-dubai-mall',
  p2: 'prj-f1-fan-zone',
  p3: 'prj-sharjah-expo',
  p4: 'prj-q4-retainer',
} as const;

export const DEMO_ACCOUNTS: DemoAccountDescriptor[] = [
  {
    userId: IDS.aisha,
    name: 'Aisha Khan',
    email: 'aisha@nexledger.demo',
    roleLabel: 'Owner / Finance Admin',
    entityName: 'Pulse Event Activations',
    tagline: 'Approvals, ledger, reports, members & settings',
  },
  {
    userId: IDS.omar,
    name: 'Omar Hassan',
    email: 'omar@nexledger.demo',
    roleLabel: 'Project Manager',
    entityName: 'Pulse Event Activations',
    tagline: 'Approves team claims, manages projects & shifts',
  },
  {
    userId: IDS.priya,
    name: 'Priya Nair',
    email: 'priya@nexledger.demo',
    roleLabel: 'Field Staff',
    entityName: 'Pulse Event Activations',
    tagline: 'Submits expense claims, views shifts & payouts',
  },
];

interface DemoState {
  version: number;
  sessionUserId: string | null;
  profiles: Profile[];
  entities: Entity[];
  members: EntityMember[];
  accounts: Account[];
  journalEntries: JournalEntry[];
  journalLines: JournalLine[];
  projects: Project[];
  shifts: WorkforceShift[];
  claims: ExpenseClaim[];
  auditLogs: AuditLog[];
  receipts: Record<string, string>;
}

/* --------------------------------- helpers -------------------------------- */

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function localDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgo(n: number, hour = 10, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysAhead(n: number, hour = 9): Date {
  return daysAgo(-n, hour);
}

function monthDay(offset: number, day: number, hour = 12): Date {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  d.setDate(Math.min(day, 28));
  d.setHours(hour, 0, 0, 0);
  return d;
}

/* ---------------------------------- seed ---------------------------------- */

function seedDemoState(): DemoState {
  const state: DemoState = {
    version: VERSION,
    sessionUserId: null,
    profiles: [],
    entities: [],
    members: [],
    accounts: [],
    journalEntries: [],
    journalLines: [],
    projects: [],
    shifts: [],
    claims: [],
    auditLogs: [],
    receipts: {},
  };

  const now = new Date();

  state.profiles = [
    { id: IDS.aisha, full_name: 'Aisha Khan', email: 'aisha@nexledger.demo', phone: '+971 50 100 0001', created_at: daysAgo(400).toISOString() },
    { id: IDS.omar, full_name: 'Omar Hassan', email: 'omar@nexledger.demo', phone: '+971 50 100 0002', created_at: daysAgo(380).toISOString() },
    { id: IDS.priya, full_name: 'Priya Nair', email: 'priya@nexledger.demo', phone: '+971 50 100 0003', created_at: daysAgo(300).toISOString() },
    { id: IDS.daniel, full_name: 'Daniel Okafor', email: 'daniel@nexledger.demo', phone: '+971 50 100 0004', created_at: daysAgo(240).toISOString() },
  ];

  state.entities = [
    {
      id: IDS.pulse,
      name: 'Pulse Event Activations',
      legal_name: 'Pulse Event Activations LLC',
      trn_number: '100234567800003',
      base_currency: 'AED',
      country_code: 'AE',
      default_vat_rate: 5,
      created_by: IDS.aisha,
      created_at: daysAgo(400).toISOString(),
    },
    {
      id: IDS.consulting,
      name: 'NexLedger Consulting',
      legal_name: 'NexLedger Consulting FZ-LLC',
      trn_number: '100987654300003',
      base_currency: 'USD',
      country_code: 'AE',
      default_vat_rate: 5,
      created_by: IDS.aisha,
      created_at: daysAgo(380).toISOString(),
    },
  ];

  const addMember = (entity_id: string, user_id: string, role: EntityRole) =>
    state.members.push({
      id: uid(),
      entity_id,
      user_id,
      role,
      is_active: true,
      joined_at: daysAgo(390).toISOString(),
    });
  addMember(IDS.pulse, IDS.aisha, 'owner');
  addMember(IDS.pulse, IDS.omar, 'project_manager');
  addMember(IDS.pulse, IDS.priya, 'field_staff');
  addMember(IDS.pulse, IDS.daniel, 'field_staff');
  addMember(IDS.consulting, IDS.aisha, 'owner');
  addMember(IDS.consulting, IDS.omar, 'finance_admin');

  // Chart of accounts
  const addAccountsFor = (entityId: string, extras: DefaultAccountTemplate[] = []) => {
    for (const t of [...DEFAULT_COA, ...extras]) {
      state.accounts.push({
        id: uid(),
        entity_id: entityId,
        code: t.code,
        name: t.name,
        type: t.type,
        system_tag: t.system_tag,
        is_active: true,
        created_at: daysAgo(400).toISOString(),
      });
    }
  };
  addAccountsFor(IDS.pulse, [
    { code: '1030', name: 'Office Equipment & Fixtures', type: 'asset', system_tag: 'EQUIPMENT' },
    { code: '5040', name: 'Staff Welfare & Per Diem', type: 'expense', system_tag: 'WELFARE_EXPENSE' },
  ]);
  addAccountsFor(IDS.consulting);

  const findAccount = (entityId: string, code: string): Account => {
    const a = state.accounts.find((x) => x.entity_id === entityId && x.code === code);
    if (!a) throw new Error(`Missing account ${code} for entity ${entityId}`);
    return a;
  };

  const logAudit = (
    entity_id: string,
    actor_id: string | null,
    table_name: string,
    record_id: string,
    action: string,
    old_data: Record<string, unknown> | null,
    new_data: Record<string, unknown> | null,
    at: Date,
  ) => {
    state.auditLogs.push({
      id: uid(),
      entity_id,
      actor_id,
      table_name,
      record_id,
      action,
      old_data,
      new_data,
      created_at: at.toISOString(),
    });
  };

  const usedNumbers = new Set<string>();
  const nextNumber = (prefix: string, dateStr: string): string => {
    let n = '';
    do {
      n = makeEntryNumber(prefix, dateStr, uid().replace(/-/g, '').slice(0, 6));
    } while (usedNumbers.has(n));
    usedNumbers.add(n);
    return n;
  };

  interface SeedLine {
    account_id?: string;
    code?: string;
    description?: string;
    debit?: number;
    credit?: number;
    vat?: number;
  }

  const addJournal = (p: {
    entityId: string;
    date: Date;
    description: string;
    prefix?: string;
    referenceType?: string;
    referenceId?: string | null;
    currency: string;
    rate?: number;
    createdBy?: string | null;
    status?: JournalEntry['status'];
    lines: SeedLine[];
  }): JournalEntry => {
    const dateStr = localDate(p.date);
    const rate = p.rate ?? 1;
    const entry: JournalEntry = {
      id: uid(),
      entity_id: p.entityId,
      entry_number: nextNumber(p.prefix ?? 'JE', dateStr),
      entry_date: dateStr,
      description: p.description,
      reference_type: p.referenceType ?? 'MANUAL',
      reference_id: p.referenceId ?? null,
      currency: p.currency,
      exchange_rate: rate,
      status: p.status ?? 'posted',
      created_by: p.createdBy ?? IDS.aisha,
      created_at: new Date(p.date.getTime() + 60 * 60 * 1000).toISOString(),
    };
    state.journalEntries.push(entry);
    for (const l of p.lines) {
      const account = l.account_id
        ? state.accounts.find((a) => a.id === l.account_id)
        : findAccount(p.entityId, l.code ?? '');
      if (!account) throw new Error('Seed account not found');
      const debit = round2(l.debit ?? 0);
      const credit = round2(l.credit ?? 0);
      state.journalLines.push({
        id: uid(),
        journal_entry_id: entry.id,
        entity_id: p.entityId,
        account_id: account.id,
        description: l.description ?? p.description,
        debit_amount: debit,
        credit_amount: credit,
        debit_base: round2(debit * rate),
        credit_base: round2(credit * rate),
        vat_amount_base: round2((l.vat ?? 0) * rate),
      });
    }
    logAudit(p.entityId, entry.created_by ?? null, 'journal_entries', entry.id, 'INSERT', null, clone(entry) as unknown as Record<string, unknown>, new Date(entry.created_at));
    return entry;
  };

  /* -------------------- Manual / operational journals -------------------- */

  const P = IDS.pulse;
  const C = IDS.consulting;

  addJournal({
    entityId: P, date: monthDay(-11, 2), description: 'Opening capital contribution', currency: 'AED',
    lines: [
      { code: '1010', description: 'Opening bank balance', debit: 350000 },
      { code: '3010', description: 'Owner capital', credit: 350000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-11, 10), description: 'Office equipment for activation sites', currency: 'AED',
    lines: [
      { code: '1030', description: 'Sound & lighting equipment', debit: 45000 },
      { code: '1010', description: 'Bank payment for equipment', credit: 45000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-2, 15), description: 'Invoice INV-2026-014 — Dubai Mall activation (Oct milestone)', referenceType: 'INVOICE', currency: 'AED',
    lines: [
      { code: '1020', description: 'Receivable from Emaar Malls', debit: 126000 },
      { code: '4010', description: 'Activation revenue', credit: 120000 },
      { code: '2050', description: 'Output VAT @ 5%', credit: 6000, vat: 6000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-2, 28), description: 'October field staff payroll', referenceType: 'PAYROLL', currency: 'AED',
    lines: [
      { code: '5010', description: 'Promoter fees — October', debit: 32000 },
      { code: '1010', description: 'Bank transfer — payroll', credit: 32000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-1, 5), description: 'Customer receipt — INV-2026-014', referenceType: 'PAYMENT', currency: 'AED',
    lines: [
      { code: '1010', description: 'Bank receipt from Emaar Malls', debit: 126000 },
      { code: '1020', description: 'Settle receivable', credit: 126000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-1, 12), description: 'Invoice INV-2026-021 — Abu Dhabi F1 Fan Zone', referenceType: 'INVOICE', currency: 'AED',
    lines: [
      { code: '1020', description: 'Receivable from Yas Marina Circuit', debit: 84000 },
      { code: '4010', description: 'Fan zone activation revenue', credit: 80000 },
      { code: '2050', description: 'Output VAT @ 5%', credit: 4000, vat: 4000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-1, 18), description: 'Activation materials — Dubai Mall', referenceType: 'BILL', currency: 'AED',
    lines: [
      { code: '5030', description: 'Branded activation materials', debit: 12000 },
      { code: '2020', description: 'Payable to Gulf Expo Supplies', credit: 12000 },
    ],
  });
  addJournal({
    entityId: P, date: monthDay(-1, 28), description: 'November field staff payroll', referenceType: 'PAYROLL', currency: 'AED',
    lines: [
      { code: '5010', description: 'Promoter fees — November', debit: 36000 },
      { code: '1010', description: 'Bank transfer — payroll', credit: 36000 },
    ],
  });
  addJournal({
    entityId: P, date: daysAgo(8, 11), description: 'Invoice INV-2026-028 — Sharjah Expo brand pop-up', referenceType: 'INVOICE', currency: 'AED',
    lines: [
      { code: '1020', description: 'Receivable from Expo Centre Sharjah', debit: 63000 },
      { code: '4010', description: 'Pop-up activation revenue', credit: 60000 },
      { code: '2050', description: 'Output VAT @ 5%', credit: 3000, vat: 3000 },
    ],
  });
  addJournal({
    entityId: P, date: daysAgo(6, 15), description: 'Vendor payment — activation materials', referenceType: 'PAYMENT', currency: 'AED',
    lines: [
      { code: '2020', description: 'Settle Gulf Expo Supplies', debit: 12000 },
      { code: '1010', description: 'Bank transfer', credit: 12000 },
    ],
  });
  addJournal({
    entityId: P, date: daysAgo(5, 16), description: 'Customer receipt — INV-2026-021', referenceType: 'PAYMENT', currency: 'AED',
    lines: [
      { code: '1010', description: 'Bank receipt from Yas Marina Circuit', debit: 84000 },
      { code: '1020', description: 'Settle receivable', credit: 84000 },
    ],
  });
  addJournal({
    entityId: P, date: daysAgo(3, 12), description: 'December field staff payroll (part 1)', referenceType: 'PAYROLL', currency: 'AED',
    lines: [
      { code: '5010', description: 'Promoter fees — December', debit: 18000 },
      { code: '1010', description: 'Bank transfer — payroll', credit: 18000 },
    ],
  });

  // NexLedger Consulting (USD)
  addJournal({
    entityId: C, date: monthDay(-11, 5), description: 'Opening capital contribution', currency: 'USD',
    lines: [
      { code: '1010', description: 'Opening bank balance', debit: 80000 },
      { code: '3010', description: 'Owner capital', credit: 80000 },
    ],
  });
  addJournal({
    entityId: C, date: monthDay(-1, 10), description: 'Invoice INV-2026-001 — November retainer, Gulf Logistics Group', referenceType: 'INVOICE', currency: 'USD',
    lines: [
      { code: '1020', description: 'Receivable from Gulf Logistics Group', debit: 21000 },
      { code: '4010', description: 'Retainer revenue', credit: 20000 },
      { code: '2050', description: 'Output VAT @ 5%', credit: 1000, vat: 1000 },
    ],
  });
  addJournal({
    entityId: C, date: monthDay(-1, 25), description: 'Contractor fees — November', referenceType: 'BILL', currency: 'USD',
    lines: [
      { code: '5010', description: 'Associate consultant fees', debit: 6500 },
      { code: '1010', description: 'Bank transfer', credit: 6500 },
    ],
  });
  addJournal({
    entityId: C, date: daysAgo(7, 10), description: 'Customer receipt — INV-2026-001', referenceType: 'PAYMENT', currency: 'USD',
    lines: [
      { code: '1010', description: 'Bank receipt from Gulf Logistics Group', debit: 21000 },
      { code: '1020', description: 'Settle receivable', credit: 21000 },
    ],
  });
  addJournal({
    entityId: C, date: daysAgo(4, 14), description: 'Invoice INV-2026-002 — December retainer, Gulf Logistics Group', referenceType: 'INVOICE', currency: 'USD',
    lines: [
      { code: '1020', description: 'Receivable from Gulf Logistics Group', debit: 15750 },
      { code: '4010', description: 'Retainer revenue', credit: 15000 },
      { code: '2050', description: 'Output VAT @ 5%', credit: 750, vat: 750 },
    ],
  });

  /* ------------------------------- Projects ------------------------------- */

  state.projects = [
    {
      id: IDS.p1, entity_id: P, name: 'Dubai Mall Ramadan Activation', client_name: 'Emaar Malls',
      location_name: 'Dubai Mall, Downtown Dubai', latitude: 25.1972, longitude: 55.2744,
      budget_amount: 250000, is_active: true, created_at: daysAgo(90).toISOString(),
    },
    {
      id: IDS.p2, entity_id: P, name: 'Abu Dhabi F1 Fan Zone', client_name: 'Yas Marina Circuit',
      location_name: 'Yas Island, Abu Dhabi', latitude: 24.4672, longitude: 54.6031,
      budget_amount: 180000, is_active: true, created_at: daysAgo(75).toISOString(),
    },
    {
      id: IDS.p3, entity_id: P, name: 'Sharjah Expo Brand Pop-up', client_name: 'Expo Centre Sharjah',
      location_name: 'Al Taawun, Sharjah', latitude: 25.2919, longitude: 55.3758,
      budget_amount: 95000, is_active: true, created_at: daysAgo(45).toISOString(),
    },
    {
      id: IDS.p4, entity_id: C, name: 'Q4 Finance Transformation Retainer', client_name: 'Gulf Logistics Group',
      location_name: 'Dubai Internet City', latitude: 25.0947, longitude: 55.1592,
      budget_amount: 60000, is_active: true, created_at: daysAgo(60).toISOString(),
    },
  ];

  /* ------------------------------ Claims ------------------------------ */

  const addClaim = (input: {
    id?: string;
    entityId: string;
    projectId: string | null;
    submittedBy: string;
    accountCode: string;
    title: string;
    merchant?: string;
    date: Date;
    createdAt?: Date;
    currency: string;
    gross: number;
    vat: number;
    receiptPath?: string | null;
  }): ExpenseClaim => {
    const gross = round2(input.gross);
    const vat = round2(input.vat);
    const createdAt = input.createdAt ?? input.date;
    const claim: ExpenseClaim = {
      id: input.id ?? uid(),
      entity_id: input.entityId,
      project_id: input.projectId,
      submitted_by: input.submittedBy,
      expense_account_id: findAccount(input.entityId, input.accountCode).id,
      title: input.title,
      merchant_name: input.merchant ?? null,
      expense_date: localDate(input.date),
      currency: input.currency,
      exchange_rate: 1,
      gross_amount: gross,
      vat_amount: vat,
      net_amount: round2(gross - vat),
      receipt_path: input.receiptPath ?? null,
      status: 'submitted',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
      journal_entry_id: null,
      created_at: createdAt.toISOString(),
    };
    state.claims.push(claim);
    logAudit(input.entityId, input.submittedBy, 'expense_claims', claim.id, 'INSERT', null, clone(claim) as unknown as Record<string, unknown>, createdAt);
    return claim;
  };

  const approveSeed = (claim: ExpenseClaim, reviewedAt: Date, reviewerId = IDS.omar, markPaid = false) => {
    const accounts = state.accounts.filter((a) => a.entity_id === claim.entity_id);
    const lineInputs = buildClaimJournalLines(claim, accounts);
    const je = addJournal({
      entityId: claim.entity_id,
      date: new Date(`${claim.expense_date}T12:00:00`),
      description: `Approved Expense Claim: ${claim.title}`,
      prefix: 'EXP',
      referenceType: 'EXPENSE_CLAIM',
      referenceId: claim.id,
      currency: claim.currency,
      rate: claim.exchange_rate,
      createdBy: reviewerId,
      lines: lineInputs.map((l) => ({
        account_id: l.account_id,
        description: l.description,
        debit: l.debit_amount,
        credit: l.credit_amount,
        vat: l.vat_amount ?? 0,
      })),
    });
    const before = clone(claim) as unknown as Record<string, unknown>;
    claim.journal_entry_id = je.id;
    claim.status = 'approved';
    claim.reviewed_by = reviewerId;
    claim.reviewed_at = reviewedAt.toISOString();
    logAudit(claim.entity_id, reviewerId, 'expense_claims', claim.id, 'UPDATE', before, clone(claim) as unknown as Record<string, unknown>, reviewedAt);
    if (markPaid) {
      const paidBefore = clone(claim) as unknown as Record<string, unknown>;
      claim.status = 'paid';
      logAudit(claim.entity_id, IDS.aisha, 'expense_claims', claim.id, 'UPDATE', paidBefore, clone(claim) as unknown as Record<string, unknown>, new Date(reviewedAt.getTime() + 2 * 86400000));
    }
  };

  const receipt = (entityId: string, userId: string, name: string) =>
    `${entityId}/${userId}/${name}`;

  const c1 = addClaim({
    entityId: P, projectId: IDS.p1, submittedBy: IDS.priya, accountCode: '5020',
    title: 'Taxi to Dubai Mall activation', merchant: 'Careem', date: daysAgo(2, 14), createdAt: daysAgo(2, 18),
    currency: 'AED', gross: 250, vat: 11.9, receiptPath: receipt(P, IDS.priya, 'receipt-careem.jpg'),
  });
  void c1;

  const c2 = addClaim({
    entityId: P, projectId: IDS.p1, submittedBy: IDS.priya, accountCode: '5030',
    title: 'Event materials — printing', merchant: 'Al Noor Printing', date: daysAgo(10, 11), createdAt: daysAgo(10, 13),
    currency: 'AED', gross: 1260, vat: 60, receiptPath: receipt(P, IDS.priya, 'receipt-printing.jpg'),
  });
  approveSeed(c2, daysAgo(9, 15), IDS.omar, true);

  const c3 = addClaim({
    entityId: P, projectId: IDS.p2, submittedBy: IDS.daniel, accountCode: '5020',
    title: 'Site transport & parking', merchant: 'Salik & RTA', date: daysAgo(19, 8), createdAt: daysAgo(19, 8),
    currency: 'AED', gross: 180, vat: 0, receiptPath: receipt(P, IDS.daniel, 'receipt-salik.jpg'),
  });
  approveSeed(c3, daysAgo(18, 10), IDS.omar, true);

  const c4 = addClaim({
    entityId: P, projectId: IDS.p3, submittedBy: IDS.priya, accountCode: '5040',
    title: 'Crew lunch — Sharjah Expo', merchant: 'Talabat', date: daysAgo(21, 13), createdAt: daysAgo(21, 13),
    currency: 'AED', gross: 420, vat: 20, receiptPath: receipt(P, IDS.priya, 'receipt-talabat.jpg'),
  });
  approveSeed(c4, daysAgo(20, 16), IDS.omar, false);

  const c5 = addClaim({
    entityId: P, projectId: IDS.p2, submittedBy: IDS.daniel, accountCode: '5020',
    title: 'Fuel reimbursement', merchant: 'ADNOC', date: daysAgo(25, 19), createdAt: daysAgo(25, 19),
    currency: 'AED', gross: 310, vat: 14.76, receiptPath: null,
  });
  {
    const before = clone(c5) as unknown as Record<string, unknown>;
    c5.status = 'rejected';
    c5.reviewed_by = IDS.omar;
    c5.reviewed_at = daysAgo(24, 9).toISOString();
    c5.rejection_reason = 'Receipt is missing the vehicle plate number. Please resubmit with the trip log attached.';
    logAudit(P, IDS.omar, 'expense_claims', c5.id, 'UPDATE', before, clone(c5) as unknown as Record<string, unknown>, daysAgo(24, 9));
  }

  addClaim({
    entityId: P, projectId: IDS.p2, submittedBy: IDS.daniel, accountCode: '5020',
    title: 'Metro & taxi — Yas Marina', merchant: 'Careem', date: daysAgo(1, 12), createdAt: daysAgo(1, 18),
    currency: 'AED', gross: 145, vat: 6.9, receiptPath: receipt(P, IDS.daniel, 'receipt-careem-2.jpg'),
  });

  addClaim({
    entityId: P, projectId: IDS.p1, submittedBy: IDS.priya, accountCode: '5040',
    title: 'Activation crew water & ice', merchant: 'Zoom', date: daysAgo(1, 15), createdAt: daysAgo(1, 20),
    currency: 'AED', gross: 95, vat: 4.52, receiptPath: receipt(P, IDS.priya, 'receipt-zoom.jpg'),
  });

  addClaim({
    entityId: C, projectId: IDS.p4, submittedBy: IDS.omar, accountCode: '5020',
    title: 'Client workshop venue deposit', merchant: 'Emirates Golf Club', date: daysAgo(3, 10), createdAt: daysAgo(3, 10),
    currency: 'USD', gross: 525, vat: 25, receiptPath: null,
  });

  /* ------------------------------- Shifts ------------------------------- */

  const addShift = (s: {
    entityId: string;
    projectId: string;
    staffId: string;
    dayOffset: number;
    startHour: number;
    endHour: number;
    startMinute?: number;
    endMinute?: number;
    status: ShiftStatus;
    clockInAt?: Date | null;
    clockOutAt?: Date | null;
    lat?: number | null;
    lng?: number | null;
    sales?: number;
    notes?: string | null;
  }) => {
    const base = daysAgo(s.dayOffset);
    const start = new Date(base);
    start.setHours(s.startHour, s.startMinute ?? 0, 0, 0);
    const end = new Date(base);
    end.setHours(s.endHour, s.endMinute ?? 0, 0, 0);
    const shift: WorkforceShift = {
      id: uid(),
      entity_id: s.entityId,
      project_id: s.projectId,
      staff_id: s.staffId,
      shift_date: localDate(base),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      status: s.status,
      clock_in_at: s.clockInAt ? s.clockInAt.toISOString() : null,
      clock_in_lat: s.clockInAt ? (s.lat ?? null) : null,
      clock_in_lng: s.clockInAt ? (s.lng ?? null) : null,
      clock_out_at: s.clockOutAt ? s.clockOutAt.toISOString() : null,
      clock_out_lat: s.clockOutAt ? (s.lat ?? null) : null,
      clock_out_lng: s.clockOutAt ? (s.lng ?? null) : null,
      sales_reported: s.sales ?? 0,
      field_notes: s.notes ?? null,
      created_at: new Date(start.getTime() - 3 * 86400000).toISOString(),
    };
    state.shifts.push(shift);
  };

  const clockAt = (dayOffset: number, hour: number, minute = 0) => {
    const d = daysAgo(dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  addShift({
    entityId: P, projectId: IDS.p1, staffId: IDS.priya, dayOffset: 1, startHour: 9, endHour: 17, status: 'completed',
    clockInAt: clockAt(1, 9, 1), clockOutAt: clockAt(1, 17, 5), lat: 25.1972, lng: 55.2744, sales: 18500,
    notes: 'Strong footfall in the evening; 2 demo units sold.',
  });
  addShift({
    entityId: P, projectId: IDS.p1, staffId: IDS.priya, dayOffset: 0, startHour: 9, endHour: 17, status: 'checked_in',
    clockInAt: clockAt(0, 8, 58), lat: 25.1974, lng: 55.2741, sales: 0, notes: 'Checked in at the main atrium stand.',
  });
  addShift({
    entityId: P, projectId: IDS.p2, staffId: IDS.daniel, dayOffset: 0, startHour: 14, endHour: 22, status: 'scheduled',
    notes: 'Report to the North Gate supervisor.',
  });
  addShift({
    entityId: P, projectId: IDS.p2, staffId: IDS.daniel, dayOffset: 2, startHour: 14, endHour: 22, status: 'completed',
    clockInAt: clockAt(2, 13, 55), clockOutAt: clockAt(2, 22, 3), lat: 24.4675, lng: 54.6033, sales: 12400,
    notes: 'Fan zone booth restocked twice.',
  });
  addShift({
    entityId: P, projectId: IDS.p3, staffId: IDS.priya, dayOffset: -2, startHour: 10, endHour: 18, status: 'scheduled',
    notes: 'Sharjah Expo Hall 3 — pop-up stand.',
  });
  addShift({
    entityId: P, projectId: IDS.p2, staffId: IDS.daniel, dayOffset: 5, startHour: 14, endHour: 22, status: 'cancelled',
    notes: 'Event postponed due to weather.',
  });

  // Deterministic ordering: newest first
  state.auditLogs.sort((a, b) => b.created_at.localeCompare(a.created_at));

  void daysAhead;
  void now;
  return state;
}

/* ------------------------------ persistence ------------------------------ */

let cache: DemoState | null = null;

function persist() {
  if (typeof window === 'undefined' || !cache) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota errors — state remains available in memory for this session.
  }
}

function load(): DemoState {
  if (cache) return cache;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && parsed.version === VERSION && Array.isArray(parsed.entities)) {
          cache = parsed;
          return cache;
        }
      }
    } catch {
      // fall through to reseed
    }
  }
  cache = seedDemoState();
  persist();
  return cache;
}

function membershipOf(state: DemoState, userId: string | null, entityId: string): EntityMember | undefined {
  if (!userId) return undefined;
  return state.members.find((m) => m.entity_id === entityId && m.user_id === userId && m.is_active);
}

function requirePermission(state: DemoState, entityId: string, permission: Parameters<typeof can>[1]) {
  const member = membershipOf(state, state.sessionUserId, entityId);
  if (!member || !can(member.role, permission)) {
    throw new Error('Access denied: your role does not permit this action.');
  }
  return member;
}

function findClaim(state: DemoState, entityId: string, claimId: string): ExpenseClaim {
  const claim = state.claims.find((c) => c.id === claimId && c.entity_id === entityId);
  if (!claim) throw new Error('Expense claim not found.');
  return claim;
}

function snapshot(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

function readFileAsDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof FileReader === 'undefined') return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/* --------------------------------- backend -------------------------------- */

export const demoBackend: Backend = {
  mode: 'demo',

  demoAccounts: () => DEMO_ACCOUNTS,

  async getAuthContext(): Promise<AuthContext | null> {
    const state = load();
    if (!state.sessionUserId) return null;
    const profile = state.profiles.find((p) => p.id === state.sessionUserId);
    if (!profile) return null;
    const memberships = state.members
      .filter((m) => m.user_id === profile.id && m.is_active)
      .map((m) => {
        const entity = state.entities.find((e) => e.id === m.entity_id);
        return entity ? { entity, role: m.role, member_id: m.id } : null;
      })
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
    return { profile, memberships };
  },

  async signIn(email: string): Promise<AuthContext> {
    const state = load();
    const profile = state.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!profile) {
      throw new Error('No demo account matches that email. Pick one of the demo personas below.');
    }
    state.sessionUserId = profile.id;
    persist();
    const ctx = await this.getAuthContext();
    if (!ctx) throw new Error('Unable to start demo session.');
    return ctx;
  },

  async signUp(): Promise<AuthContext> {
    throw new Error('Sign-up requires a connected Supabase project. Use a demo persona below to explore.');
  },

  async signOut(): Promise<void> {
    const state = load();
    state.sessionUserId = null;
    persist();
  },

  async switchDemoUser(userId: string): Promise<AuthContext> {
    const state = load();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) throw new Error('Demo persona not found.');
    state.sessionUserId = profile.id;
    persist();
    const ctx = await this.getAuthContext();
    if (!ctx) throw new Error('Unable to switch demo persona.');
    return ctx;
  },

  async resetDemo(): Promise<void> {
    cache = null;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
    load();
  },

  async createEntity(input: CreateEntityInput): Promise<string> {
    const state = load();
    if (!state.sessionUserId) throw new Error('Authentication required.');
    const entity: Entity = {
      id: uid(),
      name: input.name,
      legal_name: input.legal_name ?? null,
      trn_number: input.trn_number ?? null,
      base_currency: (input.base_currency || 'AED').toUpperCase(),
      country_code: input.country_code ?? 'AE',
      default_vat_rate: input.default_vat_rate ?? 5,
      created_by: state.sessionUserId,
      created_at: new Date().toISOString(),
    };
    state.entities.push(entity);
    state.members.push({
      id: uid(),
      entity_id: entity.id,
      user_id: state.sessionUserId,
      role: 'owner',
      is_active: true,
      joined_at: new Date().toISOString(),
    });
    for (const t of DEFAULT_COA) {
      state.accounts.push({
        id: uid(),
        entity_id: entity.id,
        code: t.code,
        name: t.name,
        type: t.type,
        system_tag: t.system_tag,
        is_active: true,
        created_at: new Date().toISOString(),
      });
    }
    persist();
    return entity.id;
  },

  async listMembers(entityId: string): Promise<MemberWithProfile[]> {
    const state = load();
    return state.members
      .filter((m) => m.entity_id === entityId)
      .map((m) => ({ ...m, profile: state.profiles.find((p) => p.id === m.user_id) }));
  },

  async updateMemberRole(memberId: string, role: EntityRole): Promise<void> {
    const state = load();
    const member = state.members.find((m) => m.id === memberId);
    if (!member) throw new Error('Member not found.');
    requirePermission(state, member.entity_id, 'manage_members');
    if (member.role === 'owner' && role !== 'owner') {
      const owners = state.members.filter(
        (m) => m.entity_id === member.entity_id && m.role === 'owner' && m.is_active,
      );
      if (owners.length <= 1) throw new Error('An entity must keep at least one owner.');
    }
    member.role = role;
    persist();
  },

  async listProfiles(): Promise<Profile[]> {
    return [...load().profiles];
  },

  async listAccounts(entityId: string): Promise<Account[]> {
    const state = load();
    return state.accounts
      .filter((a) => a.entity_id === entityId)
      .sort((a, b) => a.code.localeCompare(b.code));
  },

  async createAccount(entityId: string, input: CreateAccountInput): Promise<Account> {
    const state = load();
    requirePermission(state, entityId, 'manage_accounts');
    const code = input.code.trim();
    if (state.accounts.some((a) => a.entity_id === entityId && a.code.toLowerCase() === code.toLowerCase())) {
      throw new Error(`Account code ${code} already exists in this entity.`);
    }
    const account: Account = {
      id: uid(),
      entity_id: entityId,
      code,
      name: input.name.trim(),
      type: input.type,
      system_tag: input.system_tag ?? null,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    state.accounts.push(account);
    persist();
    return account;
  },

  async listJournals(entityId: string) {
    const state = load();
    const entries = state.journalEntries
      .filter((e) => e.entity_id === entityId)
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
    const ids = new Set(entries.map((e) => e.id));
    const lines = state.journalLines.filter((l) => ids.has(l.journal_entry_id));
    return { entries, lines };
  },

  async postJournal(entityId: string, input: PostJournalInput): Promise<JournalEntry> {
    const state = load();
    const member = requirePermission(state, entityId, 'manage_ledger');
    const check = validateJournalLines(input.lines, input.exchange_rate);
    if (!check.balanced) throw new Error(check.error ?? 'Unbalanced journal entry.');
    const entityAccounts = state.accounts.filter((a) => a.entity_id === entityId);
    const accountIds = new Set(entityAccounts.map((a) => a.id));
    for (const l of input.lines) {
      if (!accountIds.has(l.account_id)) throw new Error('One or more lines reference an account from another entity.');
    }
    const dateStr = input.entry_date;
    const rate = input.exchange_rate;
    const entry: JournalEntry = {
      id: uid(),
      entity_id: entityId,
      entry_number: makeEntryNumber('JE', dateStr, uid().replace(/-/g, '').slice(0, 6)),
      entry_date: dateStr,
      description: input.description,
      reference_type: input.reference_type ?? 'MANUAL',
      reference_id: input.reference_id ?? null,
      currency: input.currency,
      exchange_rate: rate,
      status: 'posted',
      created_by: state.sessionUserId,
      created_at: new Date().toISOString(),
    };
    state.journalEntries.push(entry);
    for (const l of input.lines) {
      const debit = round2(l.debit_amount);
      const credit = round2(l.credit_amount);
      state.journalLines.push({
        id: uid(),
        journal_entry_id: entry.id,
        entity_id: entityId,
        account_id: l.account_id,
        description: l.description ?? input.description,
        debit_amount: debit,
        credit_amount: credit,
        debit_base: round2(debit * rate),
        credit_base: round2(credit * rate),
        vat_amount_base: round2((l.vat_amount ?? 0) * rate),
      });
    }
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: member.user_id,
      table_name: 'journal_entries',
      record_id: entry.id,
      action: 'INSERT',
      old_data: null,
      new_data: snapshot(entry),
      created_at: entry.created_at,
    });
    persist();
    return entry;
  },

  async listClaims(entityId: string): Promise<ExpenseClaim[]> {
    const state = load();
    return state.claims
      .filter((c) => c.entity_id === entityId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async submitClaim(
    entityId: string,
    userId: string,
    input: SubmitClaimInput,
    receipt?: File | null,
  ): Promise<ExpenseClaim> {
    const state = load();
    const member = membershipOf(state, state.sessionUserId, entityId);
    if (!member || member.user_id !== userId || !can(member.role, 'submit_claims')) {
      throw new Error('Access denied: you cannot submit claims for this entity.');
    }
    const account = state.accounts.find((a) => a.id === input.expense_account_id && a.entity_id === entityId);
    if (!account) throw new Error('Select an expense account from this entity.');
    if (account.type !== 'expense') throw new Error('Expense claims must use an expense account.');
    if (!(input.gross_amount > 0)) throw new Error('Gross amount must be greater than zero.');
    if (input.vat_amount < 0 || input.vat_amount > input.gross_amount) {
      throw new Error('VAT amount must be between zero and the gross amount.');
    }
    if (input.project_id) {
      const projectOk = state.projects.some((p) => p.id === input.project_id && p.entity_id === entityId);
      if (!projectOk) throw new Error('Selected project was not found in this entity.');
    }

    let receiptPath: string | null = input.receipt_path ?? null;
    if (receipt) {
      receiptPath = `demo/${entityId}/${userId}/${uid().slice(0, 8)}-${receipt.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      if (receipt.size <= 1_500_000) {
        const dataUrl = await readFileAsDataUrl(receipt);
        if (dataUrl) state.receipts[receiptPath] = dataUrl;
      }
    }

    const gross = round2(input.gross_amount);
    const vat = round2(input.vat_amount);
    const claim: ExpenseClaim = {
      id: uid(),
      entity_id: entityId,
      project_id: input.project_id ?? null,
      submitted_by: userId,
      expense_account_id: input.expense_account_id,
      title: input.title.trim(),
      merchant_name: input.merchant_name?.trim() || null,
      expense_date: input.expense_date,
      currency: input.currency,
      exchange_rate: input.exchange_rate,
      gross_amount: gross,
      vat_amount: vat,
      net_amount: round2(gross - vat),
      receipt_path: receiptPath,
      status: 'submitted',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
      journal_entry_id: null,
      created_at: new Date().toISOString(),
    };
    state.claims.push(claim);
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: userId,
      table_name: 'expense_claims',
      record_id: claim.id,
      action: 'INSERT',
      old_data: null,
      new_data: snapshot(claim),
      created_at: claim.created_at,
    });
    persist();
    return claim;
  },

  async approveClaim(entityId: string, claimId: string, reviewerId: string): Promise<ExpenseClaim> {
    const state = load();
    const member = requirePermission(state, entityId, 'review_claims');
    const claim = findClaim(state, entityId, claimId);
    if (claim.status !== 'submitted' && claim.status !== 'draft') {
      throw new Error(`Only submitted claims can be approved (current status: ${claim.status}).`);
    }
    const accounts = state.accounts.filter((a) => a.entity_id === entityId);
    const staffPayable = accounts.find((a) => a.system_tag === 'STAFF_PAYABLE');
    if (!staffPayable) throw new Error('Missing system account with tag STAFF_PAYABLE for this entity.');

    // Reproduce auto_post_approved_expense() trigger
    const lines = buildClaimJournalLines(claim, accounts);
    if (lines.length < 2) throw new Error('Unable to build a balanced journal for this claim.');
    const rate = claim.exchange_rate;
    const grossBase = round2(claim.gross_amount * rate);
    const vatBase = round2(claim.vat_amount * rate);
    const netBase = round2(grossBase - vatBase);
    const entryDate = claim.expense_date;
    const entry: JournalEntry = {
      id: uid(),
      entity_id: entityId,
      entry_number: makeEntryNumber('EXP', entryDate, uid().replace(/-/g, '').slice(0, 6)),
      entry_date: entryDate,
      description: `Approved Expense Claim: ${claim.title}`,
      reference_type: 'EXPENSE_CLAIM',
      reference_id: claim.id,
      currency: claim.currency,
      exchange_rate: rate,
      status: 'posted',
      created_by: reviewerId,
      created_at: new Date().toISOString(),
    };
    // Ensure entry number uniqueness
    while (state.journalEntries.some((e) => e.entity_id === entityId && e.entry_number === entry.entry_number)) {
      entry.entry_number = makeEntryNumber('EXP', entryDate, uid().replace(/-/g, '').slice(0, 6));
    }
    state.journalEntries.push(entry);
    state.journalLines.push(
      {
        id: uid(),
        journal_entry_id: entry.id,
        entity_id: entityId,
        account_id: claim.expense_account_id,
        description: claim.title,
        debit_amount: round2(claim.gross_amount - claim.vat_amount),
        credit_amount: 0,
        debit_base: netBase,
        credit_base: 0,
        vat_amount_base: 0,
      },
    );
    if (claim.vat_amount > 0) {
      const inputVat = accounts.find((a) => a.system_tag === 'INPUT_VAT');
      if (inputVat) {
        state.journalLines.push({
          id: uid(),
          journal_entry_id: entry.id,
          entity_id: entityId,
          account_id: inputVat.id,
          description: `Input VAT on ${claim.title}`,
          debit_amount: claim.vat_amount,
          credit_amount: 0,
          debit_base: vatBase,
          credit_base: 0,
          vat_amount_base: vatBase,
        });
      }
    }
    state.journalLines.push({
      id: uid(),
      journal_entry_id: entry.id,
      entity_id: entityId,
      account_id: staffPayable.id,
      description: `Payable to staff for ${claim.title}`,
      debit_amount: 0,
      credit_amount: round2(claim.vat_amount > 0 ? claim.gross_amount : claim.gross_amount - claim.vat_amount),
      debit_base: 0,
      credit_base: round2(claim.vat_amount > 0 ? grossBase : netBase),
      vat_amount_base: 0,
    });

    const nowIso = new Date().toISOString();
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: member.user_id,
      table_name: 'journal_entries',
      record_id: entry.id,
      action: 'INSERT',
      old_data: null,
      new_data: snapshot(entry),
      created_at: nowIso,
    });

    const before = snapshot(claim);
    claim.status = 'approved';
    claim.reviewed_by = reviewerId;
    claim.reviewed_at = nowIso;
    claim.rejection_reason = null;
    claim.journal_entry_id = entry.id;
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: member.user_id,
      table_name: 'expense_claims',
      record_id: claim.id,
      action: 'UPDATE',
      old_data: before,
      new_data: snapshot(claim),
      created_at: nowIso,
    });
    persist();
    return claim;
  },

  async rejectClaim(entityId: string, claimId: string, reviewerId: string, reason: string): Promise<ExpenseClaim> {
    const state = load();
    const member = requirePermission(state, entityId, 'review_claims');
    const claim = findClaim(state, entityId, claimId);
    if (claim.status !== 'submitted') throw new Error('Only submitted claims can be rejected.');
    if (!reason.trim()) throw new Error('A rejection reason is required.');
    const before = snapshot(claim);
    claim.status = 'rejected';
    claim.reviewed_by = reviewerId;
    claim.reviewed_at = new Date().toISOString();
    claim.rejection_reason = reason.trim();
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: member.user_id,
      table_name: 'expense_claims',
      record_id: claim.id,
      action: 'UPDATE',
      old_data: before,
      new_data: snapshot(claim),
      created_at: new Date().toISOString(),
    });
    persist();
    return claim;
  },

  async markClaimPaid(entityId: string, claimId: string): Promise<ExpenseClaim> {
    const state = load();
    const member = requirePermission(state, entityId, 'mark_claims_paid');
    const claim = findClaim(state, entityId, claimId);
    if (claim.status !== 'approved') throw new Error('Only approved claims can be marked as paid.');
    const before = snapshot(claim);
    claim.status = 'paid';
    state.auditLogs.push({
      id: uid(),
      entity_id: entityId,
      actor_id: member.user_id,
      table_name: 'expense_claims',
      record_id: claim.id,
      action: 'UPDATE',
      old_data: before,
      new_data: snapshot(claim),
      created_at: new Date().toISOString(),
    });
    persist();
    return claim;
  },

  async getReceiptUrl(path: string): Promise<string | null> {
    return load().receipts[path] ?? null;
  },

  async listProjects(entityId: string): Promise<Project[]> {
    const state = load();
    return state.projects
      .filter((p) => p.entity_id === entityId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async createProject(entityId: string, input: CreateProjectInput): Promise<Project> {
    const state = load();
    requirePermission(state, entityId, 'manage_projects');
    const project: Project = {
      id: uid(),
      entity_id: entityId,
      name: input.name.trim(),
      client_name: input.client_name.trim(),
      location_name: input.location_name?.trim() || null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      budget_amount: round2(input.budget_amount ?? 0),
      is_active: input.is_active ?? true,
      created_at: new Date().toISOString(),
    };
    state.projects.push(project);
    persist();
    return project;
  },

  async listShifts(entityId: string): Promise<WorkforceShift[]> {
    const state = load();
    return state.shifts
      .filter((s) => s.entity_id === entityId)
      .sort((a, b) => b.shift_date.localeCompare(a.shift_date) || b.start_time.localeCompare(a.start_time));
  },

  async createShift(entityId: string, input: CreateShiftInput): Promise<WorkforceShift> {
    const state = load();
    requirePermission(state, entityId, 'manage_shifts');
    const projectOk = state.projects.some((p) => p.id === input.project_id && p.entity_id === entityId);
    if (!projectOk) throw new Error('Selected project does not belong to this entity.');
    const staffOk = state.members.some((m) => m.entity_id === entityId && m.user_id === input.staff_id && m.is_active);
    if (!staffOk) throw new Error('Selected staff member is not part of this entity.');
    const shift: WorkforceShift = {
      id: uid(),
      entity_id: entityId,
      project_id: input.project_id,
      staff_id: input.staff_id,
      shift_date: input.shift_date,
      start_time: new Date(input.start_time).toISOString(),
      end_time: new Date(input.end_time).toISOString(),
      status: input.status ?? 'scheduled',
      clock_in_at: null,
      clock_in_lat: null,
      clock_in_lng: null,
      clock_out_at: null,
      clock_out_lat: null,
      clock_out_lng: null,
      sales_reported: 0,
      field_notes: input.field_notes?.trim() || null,
      created_at: new Date().toISOString(),
    };
    state.shifts.push(shift);
    persist();
    return shift;
  },

  async updateShiftStatus(shiftId: string, status: ShiftStatus): Promise<WorkforceShift> {
    const state = load();
    const shift = state.shifts.find((s) => s.id === shiftId);
    if (!shift) throw new Error('Shift not found.');
    const member = membershipOf(state, state.sessionUserId, shift.entity_id);
    const isManager = Boolean(member && can(member.role, 'manage_shifts'));
    const isOwnerStaff = member?.user_id === shift.staff_id;
    if (!isManager && !isOwnerStaff) throw new Error('Access denied: you cannot update this shift.');
    shift.status = status;
    if (status === 'checked_in' && !shift.clock_in_at) {
      shift.clock_in_at = new Date().toISOString();
      shift.clock_in_lat = 25.1972;
      shift.clock_in_lng = 55.2744;
    }
    if (status === 'completed' && !shift.clock_out_at) shift.clock_out_at = new Date().toISOString();
    persist();
    return shift;
  },

  async listAuditLogs(entityId: string): Promise<AuditLog[]> {
    const state = load();
    return state.auditLogs
      .filter((a) => a.entity_id === entityId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async getTrialBalance(entityId: string) {
    const state = load();
    return computeTrialBalance(
      state.accounts.filter((a) => a.entity_id === entityId),
      state.journalEntries,
      state.journalLines,
      entityId,
    );
  },

  async getProfitAndLoss(entityId: string) {
    const state = load();
    return computeProfitAndLoss(
      state.accounts.filter((a) => a.entity_id === entityId),
      state.journalEntries,
      state.journalLines,
      entityId,
    );
  },

  async getVatSummary(entityId: string) {
    const state = load();
    return computeVatSummary(
      state.accounts.filter((a) => a.entity_id === entityId),
      state.journalEntries,
      state.journalLines,
      entityId,
    );
  },
};
