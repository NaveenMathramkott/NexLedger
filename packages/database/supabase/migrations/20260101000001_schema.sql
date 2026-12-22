-- ============================================================================
-- NexLedger — 0001: Extensions, Enums, Core Multi-Entity, Ledger, Workforce
-- ============================================================================

-- Note: gen_random_uuid() is built into PostgreSQL 13+ (no extension needed).
-- pgcrypto is enabled in seed.sql only, because it is needed for password hashing there.

-- Custom Enum Types
DO $$ BEGIN
    CREATE TYPE public.entity_role AS ENUM ('owner', 'finance_admin', 'project_manager', 'field_staff');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.account_type AS ENUM ('asset', 'liability', 'equity', 'revenue', 'expense');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.journal_status AS ENUM ('draft', 'posted', 'void');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.claim_status AS ENUM ('draft', 'submitted', 'approved', 'rejected', 'paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.shift_status AS ENUM ('scheduled', 'checked_in', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 1. User Profiles (Synced with Supabase Auth)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger to auto-create profile on user sign-up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. Business Entities (Multi-Company / Multi-Branch Support)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    legal_name TEXT,
    trn_number TEXT, -- UAE Tax Registration Number (15 digits)
    base_currency CHAR(3) NOT NULL DEFAULT 'AED',
    country_code CHAR(2) NOT NULL DEFAULT 'AE',
    default_vat_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Entity Memberships & Role-Based Access Control (RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.entity_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role public.entity_role NOT NULL DEFAULT 'field_staff',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(entity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_entity_members_user ON public.entity_members(user_id);
CREATE INDEX IF NOT EXISTS idx_entity_members_entity ON public.entity_members(entity_id);

-- ----------------------------------------------------------------------------
-- 4. Chart of Accounts (COA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chart_of_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    name TEXT NOT NULL,
    type public.account_type NOT NULL,
    system_tag VARCHAR(50), -- e.g., 'CASH', 'INPUT_VAT', 'OUTPUT_VAT', 'STAFF_PAYABLE', 'TRAVEL_EXPENSE'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(entity_id, code)
);

CREATE INDEX IF NOT EXISTS idx_coa_entity ON public.chart_of_accounts(entity_id);

-- ----------------------------------------------------------------------------
-- 5. Journal Entries (Header)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    entry_number TEXT NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT NOT NULL,
    reference_type TEXT, -- e.g., 'EXPENSE_CLAIM', 'INVOICE', 'MANUAL'
    reference_id UUID,
    currency CHAR(3) NOT NULL DEFAULT 'AED',
    exchange_rate NUMERIC(12, 6) NOT NULL DEFAULT 1.000000 CHECK (exchange_rate > 0),
    status public.journal_status NOT NULL DEFAULT 'posted',
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(entity_id, entry_number)
);

CREATE INDEX IF NOT EXISTS idx_je_entity_date ON public.journal_entries(entity_id, entry_date);

-- ----------------------------------------------------------------------------
-- 6. Journal Lines (Double-Entry Debit & Credit Rows)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    journal_entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES public.chart_of_accounts(id) ON DELETE RESTRICT,
    description TEXT,
    -- Transaction currency amounts
    debit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (debit_amount >= 0),
    credit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (credit_amount >= 0),
    -- Base entity currency amounts (after exchange_rate)
    debit_base NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (debit_base >= 0),
    credit_base NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (credit_base >= 0),
    vat_amount_base NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    CONSTRAINT chk_debit_or_credit CHECK (
        (debit_amount > 0 AND credit_amount = 0) OR
        (credit_amount > 0 AND debit_amount = 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_jl_entry ON public.journal_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_jl_account ON public.journal_lines(account_id);
CREATE INDEX IF NOT EXISTS idx_jl_entity ON public.journal_lines(entity_id);

-- ----------------------------------------------------------------------------
-- 7. Projects / Client Campaigns
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    client_name TEXT NOT NULL,
    location_name TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    budget_amount NUMERIC(14, 2) DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. Workforce Shifts & GPS Attendance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workforce_shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    shift_date DATE NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status public.shift_status NOT NULL DEFAULT 'scheduled',
    clock_in_at TIMESTAMPTZ,
    clock_in_lat DOUBLE PRECISION,
    clock_in_lng DOUBLE PRECISION,
    clock_out_at TIMESTAMPTZ,
    clock_out_lat DOUBLE PRECISION,
    clock_out_lng DOUBLE PRECISION,
    sales_reported NUMERIC(14, 2) DEFAULT 0.00,
    field_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shifts_staff ON public.workforce_shifts(staff_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_shifts_entity ON public.workforce_shifts(entity_id);

-- ----------------------------------------------------------------------------
-- 9. Staff Expense Claims & Reimbursements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    expense_account_id UUID NOT NULL REFERENCES public.chart_of_accounts(id),
    title TEXT NOT NULL,
    merchant_name TEXT,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    currency CHAR(3) NOT NULL DEFAULT 'AED',
    exchange_rate NUMERIC(12, 6) NOT NULL DEFAULT 1.000000,
    gross_amount NUMERIC(14, 2) NOT NULL CHECK (gross_amount > 0),
    vat_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (vat_amount >= 0),
    net_amount NUMERIC(14, 2) GENERATED ALWAYS AS (gross_amount - vat_amount) STORED,
    receipt_path TEXT, -- Storage path in 'receipts' private bucket
    status public.claim_status NOT NULL DEFAULT 'submitted',
    reviewed_by UUID REFERENCES public.profiles(id),
    reviewed_at TIMESTAMPTZ,
    rejection_reason TEXT,
    journal_entry_id UUID REFERENCES public.journal_entries(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claims_entity_status ON public.expense_claims(entity_id, status);
CREATE INDEX IF NOT EXISTS idx_claims_user ON public.expense_claims(submitted_by);

-- ----------------------------------------------------------------------------
-- 10. Immutable Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_id UUID NOT NULL,
    actor_id UUID REFERENCES public.profiles(id),
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    action TEXT NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    old_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs(entity_id, created_at DESC);

-- Generic Audit Trigger Function
-- NOTE: OLD is not assigned during INSERT and NEW is not assigned during DELETE.
-- Touching the unassigned record raises "record is not assigned yet", so we
-- branch on TG_OP first and only read NEW or OLD when it actually exists.
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_entity_id UUID;
    v_record_id UUID;
    v_old_data JSONB := NULL;
    v_new_data JSONB := NULL;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_entity_id := OLD.entity_id;
        v_record_id := OLD.id;
        v_old_data := to_jsonb(OLD);
    ELSIF TG_OP = 'UPDATE' THEN
        v_entity_id := NEW.entity_id;
        v_record_id := NEW.id;
        v_old_data := to_jsonb(OLD);
        v_new_data := to_jsonb(NEW);
    ELSE -- INSERT
        v_entity_id := NEW.entity_id;
        v_record_id := NEW.id;
        v_new_data := to_jsonb(NEW);
    END IF;

    INSERT INTO public.audit_logs (entity_id, actor_id, table_name, record_id, action, old_data, new_data)
    VALUES (v_entity_id, auth.uid(), TG_TABLE_NAME, v_record_id, TG_OP, v_old_data, v_new_data);

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_journal_entries ON public.journal_entries;
CREATE TRIGGER trg_audit_journal_entries
    AFTER INSERT OR UPDATE ON public.journal_entries
    FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

DROP TRIGGER IF EXISTS trg_audit_expense_claims ON public.expense_claims;
CREATE TRIGGER trg_audit_expense_claims
    AFTER INSERT OR UPDATE ON public.expense_claims
    FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
