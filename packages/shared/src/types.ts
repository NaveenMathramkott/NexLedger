/**
 * NexLedger — shared domain types.
 * These mirror the PostgreSQL schema in packages/database/supabase/migrations.
 */

export type EntityRole = 'owner' | 'finance_admin' | 'project_manager' | 'field_staff';
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type JournalStatus = 'draft' | 'posted' | 'void';
export type ClaimStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'paid';
export type ShiftStatus = 'scheduled' | 'checked_in' | 'completed' | 'cancelled';

export const ENTITY_ROLES: EntityRole[] = ['owner', 'finance_admin', 'project_manager', 'field_staff'];
export const ACCOUNT_TYPES: AccountType[] = ['asset', 'liability', 'equity', 'revenue', 'expense'];
export const CLAIM_STATUSES: ClaimStatus[] = ['draft', 'submitted', 'approved', 'rejected', 'paid'];
export const SHIFT_STATUSES: ShiftStatus[] = ['scheduled', 'checked_in', 'completed', 'cancelled'];

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Entity {
  id: string;
  name: string;
  legal_name?: string | null;
  trn_number?: string | null;
  base_currency: string;
  country_code: string;
  default_vat_rate: number;
  created_by?: string | null;
  created_at: string;
}

export interface EntityMember {
  id: string;
  entity_id: string;
  user_id: string;
  role: EntityRole;
  is_active: boolean;
  joined_at: string;
}

export interface Account {
  id: string;
  entity_id: string;
  code: string;
  name: string;
  type: AccountType;
  system_tag?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  entity_id: string;
  entry_number: string;
  entry_date: string;
  description: string;
  reference_type?: string | null;
  reference_id?: string | null;
  currency: string;
  exchange_rate: number;
  status: JournalStatus;
  created_by?: string | null;
  created_at: string;
}

export interface JournalLine {
  id: string;
  journal_entry_id: string;
  entity_id: string;
  account_id: string;
  description?: string | null;
  debit_amount: number;
  credit_amount: number;
  debit_base: number;
  credit_base: number;
  vat_amount_base: number;
}

export interface Project {
  id: string;
  entity_id: string;
  name: string;
  client_name: string;
  location_name?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  budget_amount: number;
  is_active: boolean;
  created_at: string;
}

export interface WorkforceShift {
  id: string;
  entity_id: string;
  project_id: string;
  staff_id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: ShiftStatus;
  clock_in_at?: string | null;
  clock_in_lat?: number | null;
  clock_in_lng?: number | null;
  clock_out_at?: string | null;
  clock_out_lat?: number | null;
  clock_out_lng?: number | null;
  sales_reported: number;
  field_notes?: string | null;
  created_at: string;
}

export interface ExpenseClaim {
  id: string;
  entity_id: string;
  project_id?: string | null;
  submitted_by: string;
  expense_account_id: string;
  title: string;
  merchant_name?: string | null;
  expense_date: string;
  currency: string;
  exchange_rate: number;
  gross_amount: number;
  vat_amount: number;
  net_amount: number;
  receipt_path?: string | null;
  status: ClaimStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
  journal_entry_id?: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  entity_id: string;
  actor_id?: string | null;
  table_name: string;
  record_id: string;
  action: string;
  old_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  created_at: string;
}

/* ----------------------------- Reporting views ---------------------------- */

export interface TrialBalanceRow {
  entity_id: string;
  account_id: string;
  code: string;
  account_name: string;
  account_type: AccountType;
  total_debit: number;
  total_credit: number;
  net_balance: number;
}

export interface ProfitAndLossRow {
  entity_id: string;
  period_month: string;
  category: 'revenue' | 'expense';
  code: string;
  account_name: string;
  amount_base: number;
}

export interface VatSummaryRow {
  entity_id: string;
  vat_period: string;
  output_vat_payable: number;
  input_vat_recoverable: number;
  net_vat_due: number;
}

export interface BalanceSheetLine {
  code: string;
  name: string;
  amount: number;
}

export interface BalanceSheet {
  assets: BalanceSheetLine[];
  liabilities: BalanceSheetLine[];
  equity: BalanceSheetLine[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  currentEarnings: number;
  balanced: boolean;
}

/* --------------------------------- Inputs --------------------------------- */

export interface JournalLineInput {
  account_id: string;
  description?: string;
  debit_amount: number;
  credit_amount: number;
  vat_amount?: number;
}

export interface PostJournalInput {
  entry_date: string;
  description: string;
  currency: string;
  exchange_rate: number;
  lines: JournalLineInput[];
  reference_type?: string;
  reference_id?: string | null;
}

export interface SubmitClaimInput {
  title: string;
  merchant_name?: string;
  project_id?: string | null;
  expense_account_id: string;
  expense_date: string;
  currency: string;
  exchange_rate: number;
  gross_amount: number;
  vat_amount: number;
  receipt_path?: string | null;
}

export interface CreateProjectInput {
  name: string;
  client_name: string;
  location_name?: string;
  latitude?: number | null;
  longitude?: number | null;
  budget_amount: number;
  is_active?: boolean;
}

export interface CreateShiftInput {
  project_id: string;
  staff_id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status?: ShiftStatus;
  field_notes?: string;
}

export interface CreateAccountInput {
  code: string;
  name: string;
  type: AccountType;
  system_tag?: string | null;
}

export interface CreateEntityInput {
  name: string;
  legal_name?: string;
  base_currency: string;
  trn_number?: string;
  country_code?: string;
  default_vat_rate?: number;
}

export interface MembershipContext {
  entity: Entity;
  role: EntityRole;
  member_id: string;
}

export interface AuthContext {
  profile: Profile;
  memberships: MembershipContext[];
}
