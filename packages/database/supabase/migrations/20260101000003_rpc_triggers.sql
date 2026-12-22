-- ============================================================================
-- NexLedger — 0003: Atomic PL/pgSQL RPCs & Expense-to-Ledger Auto-Posting
-- ============================================================================

-- ---------------------------------------------------------------------------
-- A. post_journal_entry (Atomic Double-Entry Validation)
-- ---------------------------------------------------------------------------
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
    IF p_lines IS NULL OR jsonb_array_length(p_lines) < 2 THEN
        RAISE EXCEPTION 'A double-entry journal must contain at least 2 lines.';
    END IF;

    -- Validate exchange rate
    IF p_exchange_rate IS NULL OR p_exchange_rate <= 0 THEN
        RAISE EXCEPTION 'Exchange rate must be greater than zero.';
    END IF;

    -- Generate sequential-style entry number
    v_entry_number := 'JE-' || TO_CHAR(p_entry_date, 'YYYYMMDD') || '-' || UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 6));

    -- Insert Journal Header
    INSERT INTO public.journal_entries (
        entity_id, entry_number, entry_date, description,
        reference_type, reference_id, currency, exchange_rate, status, created_by
    ) VALUES (
        p_entity_id, v_entry_number, p_entry_date, p_description,
        COALESCE(p_reference_type, 'MANUAL'), p_reference_id, p_currency, p_exchange_rate, 'posted', auth.uid()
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

-- ---------------------------------------------------------------------------
-- B. create_entity_with_default_coa (One-Click Company Onboarding)
-- ---------------------------------------------------------------------------
-- Drop the older 3-argument version if this file is re-run, so PostgREST
-- never has to choose between two overloads.
DROP FUNCTION IF EXISTS public.create_entity_with_default_coa(TEXT, CHAR(3), TEXT);

CREATE OR REPLACE FUNCTION public.create_entity_with_default_coa(
    p_name TEXT,
    p_base_currency CHAR(3) DEFAULT 'AED',
    p_trn_number TEXT DEFAULT NULL,
    p_legal_name TEXT DEFAULT NULL,
    p_country_code CHAR(2) DEFAULT 'AE',
    p_default_vat_rate NUMERIC DEFAULT 5.00
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_entity_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    INSERT INTO public.entities (name, legal_name, base_currency, trn_number, country_code, default_vat_rate, created_by)
    VALUES (
        p_name,
        p_legal_name,
        COALESCE(p_base_currency, 'AED'),
        p_trn_number,
        COALESCE(p_country_code, 'AE'),
        COALESCE(p_default_vat_rate, 5.00),
        auth.uid()
    )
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

-- ---------------------------------------------------------------------------
-- C. Automated Expense-to-Ledger Posting Trigger
-- ---------------------------------------------------------------------------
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

DROP TRIGGER IF EXISTS trg_auto_post_expense_claim ON public.expense_claims;
CREATE TRIGGER trg_auto_post_expense_claim
    BEFORE UPDATE ON public.expense_claims
    FOR EACH ROW EXECUTE FUNCTION public.auto_post_approved_expense();
