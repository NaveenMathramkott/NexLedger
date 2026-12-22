-- ============================================================================
-- NexLedger — 0004: Real-Time Financial Reporting Views
-- All views use security_invoker = true so underlying table RLS applies.
-- ============================================================================

-- 1. Live Trial Balance View
-- Only lines belonging to POSTED journal entries are aggregated.
CREATE OR REPLACE VIEW public.view_trial_balance
WITH (security_invoker = true) AS
SELECT
    coa.entity_id,
    coa.id AS account_id,
    coa.code,
    coa.name AS account_name,
    coa.type AS account_type,
    COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit_base ELSE 0.00 END), 0.00) AS total_debit,
    COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.credit_base ELSE 0.00 END), 0.00) AS total_credit,
    COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit_base - jl.credit_base ELSE 0.00 END), 0.00) AS net_balance
FROM public.chart_of_accounts coa
LEFT JOIN public.journal_lines jl
    ON jl.account_id = coa.id AND jl.entity_id = coa.entity_id
LEFT JOIN public.journal_entries je
    ON je.id = jl.journal_entry_id AND je.status = 'posted'
GROUP BY coa.entity_id, coa.id, coa.code, coa.name, coa.type;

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
GROUP BY coa.entity_id, DATE_TRUNC('month', je.entry_date), coa.type, coa.code, coa.name;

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
GROUP BY coa.entity_id, DATE_TRUNC('month', je.entry_date);

-- 4. Balance Sheet View (derived from the Trial Balance)
CREATE OR REPLACE VIEW public.view_balance_sheet
WITH (security_invoker = true) AS
SELECT
    entity_id,
    account_id,
    code,
    account_name,
    account_type,
    CASE
        WHEN account_type = 'asset' THEN net_balance
        ELSE -net_balance
    END AS balance
FROM public.view_trial_balance
WHERE account_type IN ('asset', 'liability', 'equity')
  AND ABS(net_balance) > 0.004;
