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
const STORAGE_KEY = 'nexledger.demo.v4';
const VERSION = 4;
const LEGACY_STORAGE_KEYS = ['nexledger.demo.v3', 'nexledger.demo.v2', 'nexledger.demo.v1'];

const DEMO_USER_ID = 'usr-demo';

export const DEMO_ACCOUNTS: DemoAccountDescriptor[] = [
  {
    userId: DEMO_USER_ID,
    name: 'Demo Owner',
    email: 'demo@nexledger.demo',
    roleLabel: 'Owner',
    entityName: 'Stored in your browser',
    tagline: 'Clean sandbox — create your first entity to begin',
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

/* ------------------------------ initial state ----------------------------- */

/**
 * The Demo Sandbox starts EMPTY on purpose: no entities, accounts, journals,
 * claims, projects, shifts or audit history are pre-seeded into localStorage.
 * The only thing that exists is one browser-only sign-in identity so you can
 * get in and create your first entity. All sample ("dummy") data lives in
 * Supabase instead — see packages/database/supabase/seed.sql and
 * SUPABASE_LEARN.md in the repo root.
 */
function createEmptyState(): DemoState {
  const now = new Date().toISOString();
  return {
    version: VERSION,
    sessionUserId: null,
    profiles: [
      {
        id: DEMO_USER_ID,
        full_name: 'Demo Owner',
        email: 'demo@nexledger.demo',
        phone: null,
        created_at: now,
      },
    ],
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
      // fall through to a fresh, empty sandbox
    }
    // Purge older demo sandboxes that were pre-filled with seeded dummy data.
    try {
      for (const key of LEGACY_STORAGE_KEYS) window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
  cache = createEmptyState();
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
      throw new Error('No demo account matches that email. Use the sandbox button above or demo@nexledger.demo.');
    }
    state.sessionUserId = profile.id;
    persist();
    const ctx = await this.getAuthContext();
    if (!ctx) throw new Error('Unable to start demo session.');
    return ctx;
  },

  async signUp(): Promise<AuthContext> {
    throw new Error('Sign-up requires a connected Supabase project. Use the sandbox button above to explore locally.');
  },

  async signOut(): Promise<void> {
    const state = load();
    state.sessionUserId = null;
    persist();
  },

  async switchDemoUser(userId: string): Promise<AuthContext> {
    const state = load();
    const profile = state.profiles.find((p) => p.id === userId);
    if (!profile) throw new Error('Demo account not found.');
    state.sessionUserId = profile.id;
    persist();
    const ctx = await this.getAuthContext();
    if (!ctx) throw new Error('Unable to switch demo account.');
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
