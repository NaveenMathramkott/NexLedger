# NexLedger — Complete Supabase & PostgreSQL Setup Guide

This document provides the complete database architecture, setup instructions, SQL schema, Row-Level Security (RLS) policies, PL/pgSQL RPC functions, automated accounting triggers, financial reporting views, storage policies, and seed data for **NexLedger**.

---

## 📋 Table of Contents

1. [Project Setup & Prerequisites](#1-project-setup--prerequisites)
2. [Database Architecture Overview](#2-database-architecture-overview)
3. [Step 1: Extensions, Enums & Core Multi-Entity Tables](#3-step-1-extensions-enums--core-multi-entity-tables)
4. [Step 2: Double-Entry Accounting & Ledger Tables](#4-step-2-double-entry-accounting--ledger-tables)
5. [Step 3: Workforce, Shifts & Expense Claims Tables](#5-step-3-workforce-shifts--expense-claims-tables)
6. [Step 4: Immutable Audit Log Table & Triggers](#6-step-4-immutable-audit-log-table--triggers)
7. [Step 5: Multi-Tenant Row-Level Security (RLS) Policies](#7-step-5-multi-tenant-row-level-security-rls-policies)
8. [Step 6: Atomic PL/pgSQL RPC Functions](#8-step-6-atomic-plpgsql-rpc-functions)
9. [Step 7: Automated Expense-to-Ledger Posting Trigger](#9-step-7-automated-expense-to-ledger-posting-trigger)
10. [Step 8: Real-Time Financial Reporting Views (Trial Balance, P&L, VAT)](#10-step-8-real-time-financial-reporting-views-trial-balance-pl-vat)
11. [Step 9: Supabase Storage Bucket & Receipt Security](#11-step-9-supabase-storage-bucket--receipt-security)
12. [Step 10: Realtime Subscriptions & Seed Helper](#12-step-10-realtime-subscriptions--seed-helper)

---

## 1. Project Setup & Prerequisites

### A. Create Supabase Project
1. Log in to [Supabase](https://supabase.com) and click **New Project**.
2. Choose a region closest to your users (e.g., **Middle East (UAE / Bahrain)** or **EU Central**).
3. Save your **Database Password**, **Project URL (`NEXT_PUBLIC_SUPABASE_URL`)**, and **Anon Key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)**.

### B. Local CLI Setup (Recommended for Migrations)
```bash
# Install Supabase CLI
npm install -g supabase

# Initialize Supabase inside your monorepo
supabase init

# Link to your remote project
supabase link --project-ref your-project-ref

# Push SQL migrations to Supabase
supabase db push
```
Alternatively, you can run each SQL block sequentially inside the **Supabase Dashboard → SQL Editor**.

---

## 2. Database Architecture Overview

* **Strict Financial Precision:** All currency amounts use `NUMERIC(14, 2)` and exchange rates use `NUMERIC(12, 6)` to eliminate floating-point rounding errors.
* **Multi-Tenant Isolation:** Every business entity (`entities`) is isolated via `entity_members` and custom `SECURITY DEFINER` RLS helper functions.
* **Double-Entry Enforcement:** Every journal entry validates `SUM(debit_base) = SUM(credit_base)` before committing.
* **Zero-Touch Accounting:** Approving a field staff expense claim automatically posts balanced debit/credit entries to the General Ledger and records a JSONB snapshot in `audit_logs`.

---

## 3. Step 1: Extensions, Enums & Core Multi-Entity Tables

Run this script first to set up UUID generation, custom enum types, user profiles (auto-synced with `auth.users`), and multi-entity organizations.

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Custom Enum Types
CREATE TYPE public.entity_role AS ENUM ('owner', 'finance_admin', 'project_manager', 'field_staff');
CREATE TYPE public.account_type AS ENUM ('asset', 'liability', 'equity', 'revenue', 'expense');
CREATE TYPE public.journal_status AS ENUM ('draft', 'posted', 'void');
CREATE TYPE public.claim_status AS ENUM ('draft', 'submitted', 'approved', 'rejected', 'paid');
CREATE TYPE public.shift_status AS ENUM ('scheduled', 'checked_in', 'completed', 'cancelled');

-- 1. User Profiles (Synced with Supabase Auth)
CREATE TABLE public.profiles (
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
    );
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Business Entities (Multi-Company / Multi-Branch Support)
CREATE TABLE public.entities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    legal_name TEXT,
    trn_number TEXT, -- UAE Tax Registration Number (15 digits)
    base_currency CHAR(3) NOT NULL DEFAULT 'AED',
    country_code CHAR(2) NOT NULL DEFAULT 'AE',
    default_vat_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Entity Memberships & Role-Based Access Control (RBAC)
CREATE TABLE public.entity_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role public.entity_role NOT NULL DEFAULT 'field_staff',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(entity_id, user_id)
);

CREATE INDEX idx_entity_members_user ON public.entity_members(user_id);
CREATE INDEX idx_entity_members_entity ON public.entity_members(entity_id);
```

---

## 4. Step 2: Double-Entry Accounting & Ledger Tables

This section defines the **Chart of Accounts**, **Journal Entries** (headers), and **Journal Lines** (debits/credits with multi-currency conversion).

```sql
-- 4. Chart of Accounts (COA)
CREATE TABLE public.chart_of_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_id UUID NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    name TEXT NOT NULL,
    type public.account_type NOT NULL,
    system_tag VARCHAR(50), -- e.g., 'CASH', 'INPUT_VAT', 'OUTPUT_VAT', 'STAFF_PAYABLE', 'TRAVEL_EXPENSE'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(entity_id, code)
);

CREATE INDEX idx_coa_entity ON public.chart_of_accounts(entity_id);

-- 5. Journal Entries (Header)
CREATE TABLE public.journal_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

CREATE INDEX idx_je_entity_date ON public.journal_entries(entity_id, entry_date);

-- 6. Journal Lines (Double-Entry Debit & Credit Rows)
CREATE TABLE public.journal_lines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

CREATE INDEX idx_jl_entry ON public.journal_lines(journal_entry_id);
CREATE INDEX idx_jl_account ON public.journal_lines(account_id);
CREATE INDEX idx_jl_entity ON public.journal_lines(entity_id);
```

---

## 5. Step 3: Workforce, Shifts & Expense Claims Tables

These tables power the **React Native Expo Mobile App** (GPS shift attendance, field sales reports, and receipt expense claims) and the **Next.js Approval Queues**.

```sql
-- 7. Projects / Client Campaigns
CREATE TABLE public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- 8. Workforce Shifts & GPS Attendance
CREATE TABLE public.workforce_shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

CREATE INDEX idx_shifts_staff ON public.workforce_shifts(staff_id, shift_date);
CREATE INDEX idx_shifts_entity ON public.workforce_shifts(entity_id);

-- 9. Staff Expense Claims & Reimbursements
CREATE TABLE public.expense_claims (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

CREATE INDEX idx_claims_entity_status ON public.expense_claims(entity_id, status);
CREATE INDEX idx_claims_user ON public.expense_claims(submitted_by);
```

---

## 6. Step 4: Immutable Audit Log Table & Triggers

Every financial or approval change is recorded automatically in `audit_logs` for enterprise compliance.

```sql
-- 10. Immutable Audit Logs
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_id UUID NOT NULL,
    actor_id UUID REFERENCES public.profiles(id),
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    action TEXT NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    old_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_entity ON public.audit_logs(entity_id, created_at DESC);

-- Generic Audit Trigger Function
CREATE OR REPLACE FUNCTION public.log_audit_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.audit_logs (entity_id, actor_id, table_name, record_id, action, old_data, new_data)
    VALUES (
        COALESCE(NEW.entity_id, OLD.entity_id),
        auth.uid(),
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        TG_OP,
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
    );
    RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_audit_journal_entries
    AFTER INSERT OR UPDATE ON public.journal_entries
    FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();

CREATE TRIGGER trg_audit_expense_claims
    AFTER INSERT OR UPDATE ON public.expense_claims
    FOR EACH ROW EXECUTE FUNCTION public.log_audit_event();
```

---

## 7. Step 5: Multi-Tenant Row-Level Security (RLS) Policies

Enable RLS across all tables and define `SECURITY DEFINER` helper functions to verify entity membership and roles cleanly without infinite recursion.

```sql
-- Helper Function 1: Check if current user belongs to entity
CREATE OR REPLACE FUNCTION public.is_entity_member(p_entity_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
    );
$$;

-- Helper Function 2: Check if current user has specific roles in entity
CREATE OR REPLACE FUNCTION public.has_entity_role(p_entity_id UUID, p_roles public.entity_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.entity_members
        WHERE entity_id = p_entity_id
          AND user_id = auth.uid()
          AND is_active = TRUE
          AND role = ANY(p_roles)
    );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chart_of_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workforce_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can view all profiles in shared entities or own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR EXISTS (
        SELECT 1 FROM public.entity_members em1
        JOIN public.entity_members em2 ON em1.entity_id = em2.entity_id
        WHERE em1.user_id = auth.uid() AND em2.user_id = profiles.id
    ));

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Entities Policies
CREATE POLICY "Members can view their entities"
    ON public.entities FOR SELECT
    USING (public.is_entity_member(id) OR created_by = auth.uid());

CREATE POLICY "Authenticated users can create entities"
    ON public.entities FOR INSERT
    WITH CHECK (auth.uid() = created_by);

-- Entity Members Policies
CREATE POLICY "Members can view team members"
    ON public.entity_members FOR SELECT
    USING (public.is_entity_member(entity_id));

CREATE POLICY "Owners and Finance Admins can manage members"
    ON public.entity_members FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

-- Chart of Accounts Policies
CREATE POLICY "Entity members can view COA"
    ON public.chart_of_accounts FOR SELECT
    USING (public.is_entity_member(entity_id));

CREATE POLICY "Finance Admins can manage COA"
    ON public.chart_of_accounts FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

-- Journal Entries & Lines Policies
CREATE POLICY "Management and Finance can view journal entries"
    ON public.journal_entries FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

CREATE POLICY "Finance Admins can manage journal entries"
    ON public.journal_entries FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));

CREATE POLICY "Management and Finance can view journal lines"
    ON public.journal_lines FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- Projects Policies
CREATE POLICY "Entity members can view projects"
    ON public.projects FOR SELECT
    USING (public.is_entity_member(entity_id));

CREATE POLICY "Managers and Admins can manage projects"
    ON public.projects FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- Workforce Shifts Policies
CREATE POLICY "Staff view own shifts; Managers/Admins view all"
    ON public.workforce_shifts FOR SELECT
    USING (
        staff_id = auth.uid() OR
        public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[])
    );

CREATE POLICY "Staff can update own shift clock-in/out"
    ON public.workforce_shifts FOR UPDATE
    USING (staff_id = auth.uid());

CREATE POLICY "Managers and Admins can manage all shifts"
    ON public.workforce_shifts FOR ALL
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- Expense Claims Policies
CREATE POLICY "Staff view own claims; Managers/Admins view all"
    ON public.expense_claims FOR SELECT
    USING (
        submitted_by = auth.uid() OR
        public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[])
    );

CREATE POLICY "Members can submit expense claims"
    ON public.expense_claims FOR INSERT
    WITH CHECK (public.is_entity_member(entity_id) AND submitted_by = auth.uid());

CREATE POLICY "Managers and Finance Admins can review/approve claims"
    ON public.expense_claims FOR UPDATE
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]));

-- Audit Logs Policies (Read-only for Owners & Finance Admins)
CREATE POLICY "Owners and Finance Admins can view audit logs"
    ON public.audit_logs FOR SELECT
    USING (public.has_entity_role(entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]));
```

---

## 8. Step 6: Atomic PL/pgSQL RPC Functions

Call these functions from Next.js or React Native via `supabase.rpc('function_name', { ... })`.

### A. `post_journal_entry` (Atomic Double-Entry Validation)
Guarantees that **Total Debits equal Total Credits** in base currency before saving.

```sql
CREATE OR REPLACE FUNCTION public.post_journal_entry(
    p_entity_id UUID,
    p_entry_date DATE,
    p_description TEXT,
    p_currency CHAR(3),
    p_exchange_rate NUMERIC,
    p_lines JSONB, -- Array of {account_id, description, debit_amount, credit_amount, vat_amount}
    p_reference_type TEXT DEFAULT 'MANUAL',
    p_reference_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_entry_id UUID;
    v_entry_number TEXT;
    v_total_debit_base NUMERIC(14, 2) := 0;
    v_total_credit_base NUMERIC(14, 2) := 0;
    v_line JSONB;
    v_debit_base NUMERIC(14, 2);
    v_credit_base NUMERIC(14, 2);
BEGIN
    -- Verify permission
    IF NOT public.has_entity_role(p_entity_id, ARRAY['owner', 'finance_admin']::public.entity_role[]) THEN
        RAISE EXCEPTION 'Access denied: Only Finance Admins or Owners can post journal entries.';
    END IF;

    -- Validate at least 2 lines exist
    IF jsonb_array_length(p_lines) < 2 THEN
        RAISE EXCEPTION 'A double-entry journal must contain at least 2 lines.';
    END IF;

    -- Generate sequential-style entry number
    v_entry_number := 'JE-' || TO_CHAR(p_entry_date, 'YYYYMMDD') || '-' || UPPER(SUBSTRING(uuid_generate_v4()::TEXT, 1, 6));

    -- Insert Journal Header
    INSERT INTO public.journal_entries (
        entity_id, entry_number, entry_date, description,
        reference_type, reference_id, currency, exchange_rate, status, created_by
    ) VALUES (
        p_entity_id, v_entry_number, p_entry_date, p_description,
        p_reference_type, p_reference_id, p_currency, p_exchange_rate, 'posted', auth.uid()
    ) RETURNING id INTO v_entry_id;

    -- Loop through lines and convert to base currency
    FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines)
    LOOP
        v_debit_base := ROUND(COALESCE((v_line->>'debit_amount')::NUMERIC, 0) * p_exchange_rate, 2);
        v_credit_base := ROUND(COALESCE((v_line->>'credit_amount')::NUMERIC, 0) * p_exchange_rate, 2);

        v_total_debit_base := v_total_debit_base + v_debit_base;
        v_total_credit_base := v_total_credit_base + v_credit_base;

        INSERT INTO public.journal_lines (
            journal_entry_id, entity_id, account_id, description,
            debit_amount, credit_amount, debit_base, credit_base, vat_amount_base
        ) VALUES (
            v_entry_id,
            p_entity_id,
            (v_line->>'account_id')::UUID,
            v_line->>'description',
            COALESCE((v_line->>'debit_amount')::NUMERIC, 0),
            COALESCE((v_line->>'credit_amount')::NUMERIC, 0),
            v_debit_base,
            v_credit_base,
            ROUND(COALESCE((v_line->>'vat_amount')::NUMERIC, 0) * p_exchange_rate, 2)
        );
    END LOOP;

    -- Enforce Double-Entry Accounting Rule
    IF v_total_debit_base <> v_total_credit_base OR v_total_debit_base <= 0 THEN
        RAISE EXCEPTION 'Unbalanced Journal Entry: Total Debits (%) != Total Credits (%)', v_total_debit_base, v_total_credit_base;
    END IF;

    RETURN v_entry_id;
END;
$$;
```

### B. `create_entity_with_default_coa` (One-Click Company Onboarding)
Creates a new business entity, assigns the creator as `owner`, and seeds a standard UAE Chart of Accounts.

```sql
CREATE OR REPLACE FUNCTION public.create_entity_with_default_coa(
    p_name TEXT,
    p_base_currency CHAR(3) DEFAULT 'AED',
    p_trn_number TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_entity_id UUID;
BEGIN
    INSERT INTO public.entities (name, base_currency, trn_number, created_by)
    VALUES (p_name, p_base_currency, p_trn_number, auth.uid())
    RETURNING id INTO v_entity_id;

    -- Add creator as Owner
    INSERT INTO public.entity_members (entity_id, user_id, role)
    VALUES (v_entity_id, auth.uid(), 'owner');

    -- Seed Standard Chart of Accounts
    INSERT INTO public.chart_of_accounts (entity_id, code, name, type, system_tag) VALUES
        (v_entity_id, '1010', 'Main Operating Bank Account', 'asset', 'CASH'),
        (v_entity_id, '1020', 'Accounts Receivable', 'asset', 'AR'),
        (v_entity_id, '1050', 'Input VAT Recoverable (5%)', 'asset', 'INPUT_VAT'),
        (v_entity_id, '2010', 'Staff Reimbursements Payable', 'liability', 'STAFF_PAYABLE'),
        (v_entity_id, '2020', 'Accounts Payable', 'liability', 'AP'),
        (v_entity_id, '2050', 'Output VAT Payable (5%)', 'liability', 'OUTPUT_VAT'),
        (v_entity_id, '3010', 'Owner Equity / Retained Earnings', 'equity', 'EQUITY'),
        (v_entity_id, '4010', 'Client Campaign & Project Revenue', 'revenue', 'REVENUE'),
        (v_entity_id, '5010', 'Field Staff Wages & Promoter Fees', 'expense', 'WAGES_EXPENSE'),
        (v_entity_id, '5020', 'Travel, Fuel & Transport Expense', 'expense', 'TRAVEL_EXPENSE'),
        (v_entity_id, '5030', 'Event Supplies & Activation Materials', 'expense', 'SUPPLIES_EXPENSE');

    RETURN v_entity_id;
END;
$$;
```

---

## 9. Step 7: Automated Expense-to-Ledger Posting Trigger

When a manager approves an expense claim (`status` changes to `'approved'`), this trigger automatically posts a balanced double-entry journal (Expense Debit + Input VAT Debit = Staff Reimbursement Payable Credit) and links the `journal_entry_id` back to the claim.

```sql
CREATE OR REPLACE FUNCTION public.auto_post_approved_expense()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_entry_id UUID;
    v_entry_number TEXT;
    v_input_vat_account UUID;
    v_staff_payable_account UUID;
    v_net_base NUMERIC(14, 2);
    v_vat_base NUMERIC(14, 2);
    v_gross_base NUMERIC(14, 2);
BEGIN
    -- Trigger only when status transitions to 'approved' and not yet posted
    IF NEW.status = 'approved' AND OLD.status <> 'approved' AND NEW.journal_entry_id IS NULL THEN
        
        -- Fetch system accounts for this entity
        SELECT id INTO v_input_vat_account FROM public.chart_of_accounts
        WHERE entity_id = NEW.entity_id AND system_tag = 'INPUT_VAT' LIMIT 1;

        SELECT id INTO v_staff_payable_account FROM public.chart_of_accounts
        WHERE entity_id = NEW.entity_id AND system_tag = 'STAFF_PAYABLE' LIMIT 1;

        IF v_staff_payable_account IS NULL THEN
            RAISE EXCEPTION 'Missing system account with tag STAFF_PAYABLE for entity %', NEW.entity_id;
        END IF;

        -- Calculate base currency amounts
        v_gross_base := ROUND(NEW.gross_amount * NEW.exchange_rate, 2);
        v_vat_base := ROUND(NEW.vat_amount * NEW.exchange_rate, 2);
        v_net_base := v_gross_base - v_vat_base;

        v_entry_number := 'EXP-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || UPPER(SUBSTRING(NEW.id::TEXT, 1, 6));

        -- Create Journal Header
        INSERT INTO public.journal_entries (
            entity_id, entry_number, entry_date, description,
            reference_type, reference_id, currency, exchange_rate, status, created_by
        ) VALUES (
            NEW.entity_id, v_entry_number, NEW.expense_date,
            'Approved Expense Claim: ' || NEW.title,
            'EXPENSE_CLAIM', NEW.id, NEW.currency, NEW.exchange_rate, 'posted', NEW.reviewed_by
        ) RETURNING id INTO v_entry_id;

        -- 1. Debit Net Expense Account
        INSERT INTO public.journal_lines (
            journal_entry_id, entity_id, account_id, description,
            debit_amount, credit_amount, debit_base, credit_base
        ) VALUES (
            v_entry_id, NEW.entity_id, NEW.expense_account_id, NEW.title,
            (NEW.gross_amount - NEW.vat_amount), 0, v_net_base, 0
        );

        -- 2. Debit Input VAT Recoverable (if VAT > 0)
        IF v_vat_base > 0 AND v_input_vat_account IS NOT NULL THEN
            INSERT INTO public.journal_lines (
                journal_entry_id, entity_id, account_id, description,
                debit_amount, credit_amount, debit_base, credit_base, vat_amount_base
            ) VALUES (
                v_entry_id, NEW.entity_id, v_input_vat_account, 'Input VAT on ' || NEW.title,
                NEW.vat_amount, 0, v_vat_base, 0, v_vat_base
            );
        END IF;

        -- 3. Credit Staff Reimbursements Payable (Gross Total)
        INSERT INTO public.journal_lines (
            journal_entry_id, entity_id, account_id, description,
            debit_amount, credit_amount, debit_base, credit_base
        ) VALUES (
            v_entry_id, NEW.entity_id, v_staff_payable_account, 'Payable to staff for ' || NEW.title,
            0, NEW.gross_amount, 0, v_gross_base
        );

        -- Link journal entry back to expense claim
        NEW.journal_entry_id := v_entry_id;
        NEW.reviewed_at := COALESCE(NEW.reviewed_at, NOW());
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_post_expense_claim
    BEFORE UPDATE ON public.expense_claims
    FOR EACH ROW EXECUTE FUNCTION public.auto_post_approved_expense();
```

---

## 10. Step 8: Real-Time Financial Reporting Views (Trial Balance, P&L, VAT)

Query these views directly from Next.js (`supabase.from('view_trial_balance').select('*')`)—they automatically inherit underlying table RLS via `security_invoker = true`.

```sql
-- 1. Live Trial Balance View
CREATE OR REPLACE VIEW public.view_trial_balance
WITH (security_invoker = true) AS
SELECT
    coa.entity_id,
    coa.id AS account_id,
    coa.code,
    coa.name AS account_name,
    coa.type AS account_type,
    COALESCE(SUM(jl.debit_base), 0.00) AS total_debit,
    COALESCE(SUM(jl.credit_base), 0.00) AS total_credit,
    COALESCE(SUM(jl.debit_base - jl.credit_base), 0.00) AS net_balance
FROM public.chart_of_accounts coa
LEFT JOIN public.journal_lines jl ON jl.account_id = coa.id
LEFT JOIN public.journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
GROUP BY coa.entity_id, coa.id, coa.code, coa.name, coa.type
ORDER BY coa.code;

-- 2. Profit & Loss (P&L) Summary View
CREATE OR REPLACE VIEW public.view_profit_and_loss
WITH (security_invoker = true) AS
SELECT
    coa.entity_id,
    DATE_TRUNC('month', je.entry_date)::DATE AS period_month,
    coa.type AS category, -- 'revenue' or 'expense'
    coa.code,
    coa.name AS account_name,
    CASE
        WHEN coa.type = 'revenue' THEN COALESCE(SUM(jl.credit_base - jl.debit_base), 0.00)
        WHEN coa.type = 'expense' THEN COALESCE(SUM(jl.debit_base - jl.credit_base), 0.00)
        ELSE 0.00
    END AS amount_base
FROM public.chart_of_accounts coa
JOIN public.journal_lines jl ON jl.account_id = coa.id
JOIN public.journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
WHERE coa.type IN ('revenue', 'expense')
GROUP BY coa.entity_id, DATE_TRUNC('month', je.entry_date), coa.type, coa.code, coa.name
ORDER BY period_month DESC, coa.code;

-- 3. UAE 5% VAT Summary View (Output VAT vs. Input VAT)
CREATE OR REPLACE VIEW public.view_vat_summary
WITH (security_invoker = true) AS
SELECT
    coa.entity_id,
    DATE_TRUNC('month', je.entry_date)::DATE AS vat_period,
    COALESCE(SUM(CASE WHEN coa.system_tag = 'OUTPUT_VAT' THEN jl.credit_base - jl.debit_base ELSE 0 END), 0.00) AS output_vat_payable,
    COALESCE(SUM(CASE WHEN coa.system_tag = 'INPUT_VAT' THEN jl.debit_base - jl.credit_base ELSE 0 END), 0.00) AS input_vat_recoverable,
    COALESCE(SUM(
        CASE
            WHEN coa.system_tag = 'OUTPUT_VAT' THEN (jl.credit_base - jl.debit_base)
            WHEN coa.system_tag = 'INPUT_VAT' THEN -(jl.debit_base - jl.credit_base)
            ELSE 0
        END
    ), 0.00) AS net_vat_due
FROM public.chart_of_accounts coa
JOIN public.journal_lines jl ON jl.account_id = coa.id
JOIN public.journal_entries je ON je.id = jl.journal_entry_id AND je.status = 'posted'
WHERE coa.system_tag IN ('OUTPUT_VAT', 'INPUT_VAT')
GROUP BY coa.entity_id, DATE_TRUNC('month', je.entry_date)
ORDER BY vat_period DESC;
```

---

## 11. Step 9: Supabase Storage Bucket & Receipt Security

Create a private bucket named `receipts` where files are stored under the path convention `{entity_id}/{user_id}/{filename}`.

```sql
-- Create Private Bucket for Receipts & Field Documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Allow Entity Members to upload receipts into their entity folder
CREATE POLICY "Members can upload receipts to their entity folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'receipts' AND
    public.is_entity_member((storage.foldername(name))[1]::UUID)
);

-- Allow uploader OR Managers/Finance Admins to view/generate signed URLs for receipts
CREATE POLICY "Staff view own receipts; Managers/Admins view entity receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'receipts' AND (
        (storage.foldername(name))[2] = auth.uid()::TEXT OR
        public.has_entity_role(
            (storage.foldername(name))[1]::UUID,
            ARRAY['owner', 'finance_admin', 'project_manager']::public.entity_role[]
        )
    )
);
```

---

## 12. Step 10: Realtime Subscriptions & Seed Helper

Enable Supabase Realtime so the **Next.js Admin Dashboard** and **React Native Expo App** update instantaneously when claims are submitted/approved or shifts are clocked in.

```sql
-- Enable Realtime on operational tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.expense_claims;
ALTER PUBLICATION supabase_realtime ADD TABLE public.workforce_shifts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.journal_entries;
```

### Quick Client Usage Examples (TypeScript)

```typescript
// 1. Onboard a new company with default UAE Chart of Accounts
const { data: entityId, error } = await supabase.rpc('create_entity_with_default_coa', {
  p_name: 'Pulse Event Activations LLC',
  p_base_currency: 'AED',
  p_trn_number: '100234567800003',
});

// 2. Approve an Expense Claim (Automatically triggers Double-Entry Ledger Posting!)
const { error: approveError } = await supabase
  .from('expense_claims')
  .update({ status: 'approved', reviewed_by: currentUser.id })
  .eq('id', claimId);

// 3. Fetch Live Trial Balance
const { data: trialBalance } = await supabase
  .from('view_trial_balance')
  .select('*')
  .eq('entity_id', activeEntityId);
```
