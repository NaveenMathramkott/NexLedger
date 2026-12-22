import type {
  Account,
  AuditLog,
  AuthContext,
  CreateAccountInput,
  CreateEntityInput,
  CreateProjectInput,
  CreateShiftInput,
  EntityMember,
  EntityRole,
  ExpenseClaim,
  JournalEntry,
  JournalLine,
  PostJournalInput,
  Profile,
  ProfitAndLossRow,
  Project,
  ShiftStatus,
  SubmitClaimInput,
  TrialBalanceRow,
  VatSummaryRow,
  WorkforceShift,
} from '@nexledger/shared';

export interface MemberWithProfile extends EntityMember {
  profile?: Profile;
}

/**
 * The single backend contract for the app, implemented by Supabase
 * (Auth, Postgres RLS, RPCs, Storage and Realtime). Pages only talk to this
 * interface via React Query.
 */
export interface Backend {
  /* Auth */
  getAuthContext(): Promise<AuthContext | null>;
  signIn(email: string, password: string): Promise<AuthContext>;
  signUp(input: { full_name: string; email: string; password: string }): Promise<AuthContext>;
  signOut(): Promise<void>;

  /* Entities & members */
  createEntity(input: CreateEntityInput): Promise<string>;
  listMembers(entityId: string): Promise<MemberWithProfile[]>;
  updateMemberRole(memberId: string, role: EntityRole): Promise<void>;
  listProfiles(): Promise<Profile[]>;

  /* Chart of accounts */
  listAccounts(entityId: string): Promise<Account[]>;
  createAccount(entityId: string, input: CreateAccountInput): Promise<Account>;

  /* General ledger */
  listJournals(entityId: string): Promise<{ entries: JournalEntry[]; lines: JournalLine[] }>;
  postJournal(entityId: string, input: PostJournalInput): Promise<JournalEntry>;

  /* Expense claims */
  listClaims(entityId: string): Promise<ExpenseClaim[]>;
  submitClaim(
    entityId: string,
    userId: string,
    input: SubmitClaimInput,
    receipt?: File | null,
  ): Promise<ExpenseClaim>;
  approveClaim(entityId: string, claimId: string, reviewerId: string): Promise<ExpenseClaim>;
  rejectClaim(
    entityId: string,
    claimId: string,
    reviewerId: string,
    reason: string,
  ): Promise<ExpenseClaim>;
  markClaimPaid(entityId: string, claimId: string): Promise<ExpenseClaim>;
  getReceiptUrl(path: string): Promise<string | null>;

  /* Projects */
  listProjects(entityId: string): Promise<Project[]>;
  createProject(entityId: string, input: CreateProjectInput): Promise<Project>;

  /* Workforce */
  listShifts(entityId: string): Promise<WorkforceShift[]>;
  createShift(entityId: string, input: CreateShiftInput): Promise<WorkforceShift>;
  updateShiftStatus(shiftId: string, status: ShiftStatus): Promise<WorkforceShift>;

  /* Audit */
  listAuditLogs(entityId: string): Promise<AuditLog[]>;

  /* Reporting views */
  getTrialBalance(entityId: string): Promise<TrialBalanceRow[]>;
  getProfitAndLoss(entityId: string): Promise<ProfitAndLossRow[]>;
  getVatSummary(entityId: string): Promise<VatSummaryRow[]>;
}
