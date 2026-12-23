"use client";

import type {
  Account,
  AuditLog,
  AuthContext,
  CreateAccountInput,
  CreateEntityInput,
  CreateProjectInput,
  CreateShiftInput,
  Entity,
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
} from "@nexledger/shared";
import { getSupabase, SUPABASE_ENV_ERROR } from "../supabase/client";
import type { Backend, MemberWithProfile } from "./types";
import { toast } from "sonner";

function sb() {
  const client = getSupabase();
  if (!client) throw new Error(SUPABASE_ENV_ERROR);
  return client;
}

async function unwrap<T>(
  promise: PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T> {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data as T;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "receipt";
}

export const supabaseBackend: Backend = {
  /* --------------------------------- auth -------------------------------- */

  async getAuthContext(): Promise<AuthContext | null> {
    const client = sb();
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) return null;
    const user = userData.user;

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    if (!profile) return null;

    const members = await unwrap<
      Array<EntityMember & { entities: Entity | null }>
    >(
      client
        .from("entity_members")
        .select("*, entities(*)")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("joined_at", { ascending: true }),
    );

    const memberships = members
      .filter((m) => m.entities)
      .map((m) => ({
        entity: m.entities as Entity,
        role: m.role,
        member_id: m.id,
      }));

    return { profile: profile as Profile, memberships };
  },

  async signIn(email: string, password: string): Promise<AuthContext> {
    const client = sb();
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
    const ctx = await this.getAuthContext();
    if (!ctx)
      throw new Error(
        "Signed in, but no profile was found. Please contact your administrator.",
      );
    return ctx;
  },

  async signUp(input): Promise<AuthContext> {
    const client = sb();
    const { data, error } = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { full_name: input.full_name.trim() } },
    });
    if (error) throw new Error(error.message);
    if (!data.session) {
      toast.success(
        "Account created. Check your inbox to confirm your email address, then sign in.",
      );
    }
    const ctx = await this.getAuthContext();
    if (!ctx)
      throw new Error(
        "Account created, but the profile is not ready yet. Try signing in.",
      );
    return ctx;
  },

  async signOut(): Promise<void> {
    const client = sb();
    await client.auth.signOut();
  },

  /* ---------------------------- entities & team --------------------------- */

  async createEntity(input: CreateEntityInput): Promise<string> {
    const client = sb();
    const id = await unwrap<string>(
      client.rpc("create_entity_with_default_coa", {
        p_name: input.name.trim(),
        p_base_currency: (input.base_currency || "AED").toUpperCase(),
        p_trn_number: input.trn_number?.trim() || null,
        p_legal_name: input.legal_name?.trim() || null,
        p_country_code: (input.country_code || "AE").toUpperCase(),
        p_default_vat_rate: input.default_vat_rate ?? 5,
      }),
    );
    return id;
  },

  async listMembers(entityId: string): Promise<MemberWithProfile[]> {
    const client = sb();
    const [members, profiles] = await Promise.all([
      unwrap<EntityMember[]>(
        client.from("entity_members").select("*").eq("entity_id", entityId),
      ),
      this.listProfiles(),
    ]);
    const byId = new Map(profiles.map((p) => [p.id, p]));
    return members.map((m) => ({ ...m, profile: byId.get(m.user_id) }));
  },

  async updateMemberRole(memberId: string, role: EntityRole): Promise<void> {
    const client = sb();
    const { error } = await client
      .from("entity_members")
      .update({ role })
      .eq("id", memberId);
    if (error) throw new Error(error.message);
  },

  async listProfiles(): Promise<Profile[]> {
    const client = sb();
    return unwrap<Profile[]>(
      client.from("profiles").select("*").order("full_name"),
    );
  },

  /* --------------------------- chart of accounts -------------------------- */

  async listAccounts(entityId: string): Promise<Account[]> {
    const client = sb();
    return unwrap<Account[]>(
      client
        .from("chart_of_accounts")
        .select("*")
        .eq("entity_id", entityId)
        .order("code"),
    );
  },

  async createAccount(
    entityId: string,
    input: CreateAccountInput,
  ): Promise<Account> {
    const client = sb();
    return unwrap<Account>(
      client
        .from("chart_of_accounts")
        .insert({
          entity_id: entityId,
          code: input.code.trim(),
          name: input.name.trim(),
          type: input.type,
          system_tag: input.system_tag ?? null,
        })
        .select("*")
        .single(),
    );
  },

  /* -------------------------------- ledger -------------------------------- */

  async listJournals(entityId: string) {
    const client = sb();
    const [entries, lines] = await Promise.all([
      unwrap<JournalEntry[]>(
        client
          .from("journal_entries")
          .select("*")
          .eq("entity_id", entityId)
          .order("entry_date", { ascending: false })
          .order("created_at", { ascending: false }),
      ),
      unwrap<JournalLine[]>(
        client.from("journal_lines").select("*").eq("entity_id", entityId),
      ),
    ]);
    return { entries, lines };
  },

  async postJournal(
    entityId: string,
    input: PostJournalInput,
  ): Promise<JournalEntry> {
    const client = sb();
    const entryId = await unwrap<string>(
      client.rpc("post_journal_entry", {
        p_entity_id: entityId,
        p_entry_date: input.entry_date,
        p_description: input.description,
        p_currency: input.currency,
        p_exchange_rate: input.exchange_rate,
        p_lines: input.lines.map((l) => ({
          account_id: l.account_id,
          description: l.description ?? "",
          debit_amount: l.debit_amount,
          credit_amount: l.credit_amount,
          vat_amount: l.vat_amount ?? 0,
        })),
        p_reference_type: input.reference_type ?? "MANUAL",
        p_reference_id: input.reference_id ?? null,
      }),
    );
    return unwrap<JournalEntry>(
      client.from("journal_entries").select("*").eq("id", entryId).single(),
    );
  },

  /* --------------------------------- claims -------------------------------- */

  async listClaims(entityId: string): Promise<ExpenseClaim[]> {
    const client = sb();
    return unwrap<ExpenseClaim[]>(
      client
        .from("expense_claims")
        .select("*")
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false }),
    );
  },

  async submitClaim(
    entityId: string,
    userId: string,
    input: SubmitClaimInput,
    receipt?: File | null,
  ): Promise<ExpenseClaim> {
    const client = sb();
    let receiptPath: string | null = input.receipt_path ?? null;

    if (receipt) {
      const path = `${entityId}/${userId}/${Date.now()}-${sanitizeFilename(receipt.name)}`;
      const { error: uploadError } = await client.storage
        .from("receipts")
        .upload(path, receipt, {
          upsert: false,
          contentType: receipt.type || "application/octet-stream",
        });
      if (uploadError)
        throw new Error(`Receipt upload failed: ${uploadError.message}`);
      receiptPath = path;
    }

    return unwrap<ExpenseClaim>(
      client
        .from("expense_claims")
        .insert({
          entity_id: entityId,
          project_id: input.project_id || null,
          submitted_by: userId,
          expense_account_id: input.expense_account_id,
          title: input.title.trim(),
          merchant_name: input.merchant_name?.trim() || null,
          expense_date: input.expense_date,
          currency: input.currency,
          exchange_rate: input.exchange_rate,
          gross_amount: input.gross_amount,
          vat_amount: input.vat_amount,
          receipt_path: receiptPath,
          status: "submitted",
        })
        .select("*")
        .single(),
    );
  },

  async approveClaim(
    entityId: string,
    claimId: string,
    reviewerId: string,
  ): Promise<ExpenseClaim> {
    const client = sb();
    return unwrap<ExpenseClaim>(
      client
        .from("expense_claims")
        .update({
          status: "approved",
          reviewed_by: reviewerId,
          reviewed_at: new Date().toISOString(),
          rejection_reason: null,
        })
        .eq("id", claimId)
        .eq("entity_id", entityId)
        .select("*")
        .single(),
    );
  },

  async rejectClaim(
    entityId: string,
    claimId: string,
    reviewerId: string,
    reason: string,
  ): Promise<ExpenseClaim> {
    const client = sb();
    if (!reason.trim()) throw new Error("A rejection reason is required.");
    return unwrap<ExpenseClaim>(
      client
        .from("expense_claims")
        .update({
          status: "rejected",
          reviewed_by: reviewerId,
          reviewed_at: new Date().toISOString(),
          rejection_reason: reason.trim(),
        })
        .eq("id", claimId)
        .eq("entity_id", entityId)
        .select("*")
        .single(),
    );
  },

  async markClaimPaid(
    entityId: string,
    claimId: string,
  ): Promise<ExpenseClaim> {
    const client = sb();
    return unwrap<ExpenseClaim>(
      client
        .from("expense_claims")
        .update({ status: "paid" })
        .eq("id", claimId)
        .eq("entity_id", entityId)
        .select("*")
        .single(),
    );
  },

  async getReceiptUrl(path: string): Promise<string | null> {
    const client = sb();
    const { data, error } = await client.storage
      .from("receipts")
      .createSignedUrl(path, 60 * 10);
    if (error) return null;
    return data?.signedUrl ?? null;
  },

  /* -------------------------------- projects ------------------------------- */

  async listProjects(entityId: string): Promise<Project[]> {
    const client = sb();
    return unwrap<Project[]>(
      client
        .from("projects")
        .select("*")
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false }),
    );
  },

  async createProject(
    entityId: string,
    input: CreateProjectInput,
  ): Promise<Project> {
    const client = sb();
    return unwrap<Project>(
      client
        .from("projects")
        .insert({
          entity_id: entityId,
          name: input.name.trim(),
          client_name: input.client_name.trim(),
          location_name: input.location_name?.trim() || null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          budget_amount: input.budget_amount ?? 0,
          is_active: input.is_active ?? true,
        })
        .select("*")
        .single(),
    );
  },

  /* -------------------------------- workforce ------------------------------ */

  async listShifts(entityId: string): Promise<WorkforceShift[]> {
    const client = sb();
    return unwrap<WorkforceShift[]>(
      client
        .from("workforce_shifts")
        .select("*")
        .eq("entity_id", entityId)
        .order("shift_date", { ascending: false })
        .order("start_time", { ascending: false }),
    );
  },

  async createShift(
    entityId: string,
    input: CreateShiftInput,
  ): Promise<WorkforceShift> {
    const client = sb();
    return unwrap<WorkforceShift>(
      client
        .from("workforce_shifts")
        .insert({
          entity_id: entityId,
          project_id: input.project_id,
          staff_id: input.staff_id,
          shift_date: input.shift_date,
          start_time: new Date(input.start_time).toISOString(),
          end_time: new Date(input.end_time).toISOString(),
          status: input.status ?? "scheduled",
          field_notes: input.field_notes?.trim() || null,
        })
        .select("*")
        .single(),
    );
  },

  async updateShiftStatus(
    shiftId: string,
    status: ShiftStatus,
  ): Promise<WorkforceShift> {
    const client = sb();
    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = { status };
    if (status === "checked_in") patch.clock_in_at = nowIso;
    if (status === "completed") patch.clock_out_at = nowIso;
    return unwrap<WorkforceShift>(
      client
        .from("workforce_shifts")
        .update(patch)
        .eq("id", shiftId)
        .select("*")
        .single(),
    );
  },

  /* ---------------------------------- audit -------------------------------- */

  async listAuditLogs(entityId: string): Promise<AuditLog[]> {
    const client = sb();
    return unwrap<AuditLog[]>(
      client
        .from("audit_logs")
        .select("*")
        .eq("entity_id", entityId)
        .order("created_at", { ascending: false })
        .limit(300),
    );
  },

  /* --------------------------------- reports ------------------------------- */

  async getTrialBalance(entityId: string): Promise<TrialBalanceRow[]> {
    const client = sb();
    const rows = await unwrap<TrialBalanceRow[]>(
      client
        .from("view_trial_balance")
        .select("*")
        .eq("entity_id", entityId)
        .order("code"),
    );
    return rows.map((r) => ({
      ...r,
      total_debit: Number(r.total_debit) || 0,
      total_credit: Number(r.total_credit) || 0,
      net_balance: Number(r.net_balance) || 0,
    }));
  },

  async getProfitAndLoss(entityId: string): Promise<ProfitAndLossRow[]> {
    const client = sb();
    const rows = await unwrap<ProfitAndLossRow[]>(
      client.from("view_profit_and_loss").select("*").eq("entity_id", entityId),
    );
    return rows
      .map((r) => ({ ...r, amount_base: Number(r.amount_base) || 0 }))
      .sort(
        (a, b) =>
          String(b.period_month).localeCompare(String(a.period_month)) ||
          a.code.localeCompare(b.code),
      );
  },

  async getVatSummary(entityId: string): Promise<VatSummaryRow[]> {
    const client = sb();
    const rows = await unwrap<VatSummaryRow[]>(
      client.from("view_vat_summary").select("*").eq("entity_id", entityId),
    );
    return rows
      .map((r) => ({
        ...r,
        output_vat_payable: Number(r.output_vat_payable) || 0,
        input_vat_recoverable: Number(r.input_vat_recoverable) || 0,
        net_vat_due: Number(r.net_vat_due) || 0,
      }))
      .sort((a, b) => String(b.vat_period).localeCompare(String(a.vat_period)));
  },
};
