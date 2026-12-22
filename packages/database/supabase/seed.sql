-- ============================================================================
-- NexLedger — Demo Seed Data (Supabase local / staging)
-- All demo users share the password: Demo@1234
--   aisha@nexledger.demo   Owner / Finance Admin (both entities)
--   omar@nexledger.demo    Project Manager (Pulse) / Finance Admin (NexLedger Consulting)
--   priya@nexledger.demo   Field Staff (Pulse)
--   daniel@nexledger.demo  Field Staff (Pulse)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Auth users (the on_auth_user_created trigger creates public.profiles)
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
) VALUES
    ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'aisha@nexledger.demo', extensions.crypt('Demo@1234', extensions.gen_salt('bf')), NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Aisha Khan"}', NOW(), NOW(), '', '', '', ''),
    ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'omar@nexledger.demo', extensions.crypt('Demo@1234', extensions.gen_salt('bf')), NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Omar Hassan"}', NOW(), NOW(), '', '', '', ''),
    ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'priya@nexledger.demo', extensions.crypt('Demo@1234', extensions.gen_salt('bf')), NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Priya Nair"}', NOW(), NOW(), '', '', '', ''),
    ('44444444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'daniel@nexledger.demo', extensions.crypt('Demo@1234', extensions.gen_salt('bf')), NOW(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Daniel Okafor"}', NOW(), NOW(), '', '', '', '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
SELECT
    u.id::TEXT,
    u.id,
    jsonb_build_object('sub', u.id::TEXT, 'email', u.email, 'email_verified', TRUE, 'phone_verified', FALSE),
    'email', NOW(), NOW(), NOW()
FROM auth.users u
WHERE u.email IN ('aisha@nexledger.demo', 'omar@nexledger.demo', 'priya@nexledger.demo', 'daniel@nexledger.demo')
ON CONFLICT DO NOTHING;

UPDATE public.profiles SET phone = '+971501000001' WHERE id = '11111111-1111-4111-8111-111111111111';
UPDATE public.profiles SET phone = '+971501000002' WHERE id = '22222222-2222-4222-8222-222222222222';
UPDATE public.profiles SET phone = '+971501000003' WHERE id = '33333333-3333-4333-8333-333333333333';
UPDATE public.profiles SET phone = '+971501000004' WHERE id = '44444444-4444-4444-8444-444444444444';

-- ---------------------------------------------------------------------------
-- Entities
-- ---------------------------------------------------------------------------
INSERT INTO public.entities (id, name, legal_name, trn_number, base_currency, country_code, default_vat_rate, created_by) VALUES
    ('a0000000-0000-4000-8000-000000000001', 'Pulse Event Activations', 'Pulse Event Activations LLC',
     '100234567800003', 'AED', 'AE', 5.00, '11111111-1111-4111-8111-111111111111'),
    ('a0000000-0000-4000-8000-000000000002', 'NexLedger Consulting', 'NexLedger Consulting FZ-LLC',
     '100987654300003', 'USD', 'AE', 5.00, '11111111-1111-4111-8111-111111111111')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.entity_members (entity_id, user_id, role) VALUES
    ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'owner'),
    ('a0000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'project_manager'),
    ('a0000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333', 'field_staff'),
    ('a0000000-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'field_staff'),
    ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'owner'),
    ('a0000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'finance_admin')
ON CONFLICT (entity_id, user_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Chart of Accounts
-- ---------------------------------------------------------------------------
INSERT INTO public.chart_of_accounts (entity_id, code, name, type, system_tag)
SELECT e.id, d.code, d.name, d.type::public.account_type, d.system_tag
FROM public.entities e
CROSS JOIN (VALUES
    ('1010', 'Main Operating Bank Account', 'asset', 'CASH'),
    ('1020', 'Accounts Receivable', 'asset', 'AR'),
    ('1050', 'Input VAT Recoverable (5%)', 'asset', 'INPUT_VAT'),
    ('2010', 'Staff Reimbursements Payable', 'liability', 'STAFF_PAYABLE'),
    ('2020', 'Accounts Payable', 'liability', 'AP'),
    ('2050', 'Output VAT Payable (5%)', 'liability', 'OUTPUT_VAT'),
    ('3010', 'Owner Equity / Retained Earnings', 'equity', 'EQUITY'),
    ('4010', 'Client Campaign & Project Revenue', 'revenue', 'REVENUE'),
    ('5010', 'Field Staff Wages & Promoter Fees', 'expense', 'WAGES_EXPENSE'),
    ('5020', 'Travel, Fuel & Transport Expense', 'expense', 'TRAVEL_EXPENSE'),
    ('5030', 'Event Supplies & Activation Materials', 'expense', 'SUPPLIES_EXPENSE')
) AS d(code, name, type, system_tag)
WHERE e.id IN ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002')
ON CONFLICT (entity_id, code) DO NOTHING;

-- Extra accounts for the primary entity
INSERT INTO public.chart_of_accounts (entity_id, code, name, type, system_tag) VALUES
    ('a0000000-0000-4000-8000-000000000001', '1030', 'Office Equipment & Fixtures', 'asset', 'EQUIPMENT'),
    ('a0000000-0000-4000-8000-000000000001', '5040', 'Staff Welfare & Per Diem', 'expense', 'WELFARE_EXPENSE')
ON CONFLICT (entity_id, code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
INSERT INTO public.projects (id, entity_id, name, client_name, location_name, latitude, longitude, budget_amount, is_active) VALUES
    ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Dubai Mall Ramadan Activation', 'Emaar Malls', 'Dubai Mall, Downtown Dubai', 25.1972, 55.2744, 250000, TRUE),
    ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Abu Dhabi F1 Fan Zone', 'Yas Marina Circuit', 'Yas Island, Abu Dhabi', 24.4672, 54.6031, 180000, TRUE),
    ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Sharjah Expo Brand Pop-up', 'Expo Centre Sharjah', 'Al Taawun, Sharjah', 25.2919, 55.3758, 95000, TRUE),
    ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000002', 'Q4 Finance Transformation Retainer', 'Gulf Logistics Group', 'Dubai Internet City', 25.0947, 55.1592, 60000, TRUE)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Manual / operational journal entries — Pulse Event Activations (AED)
-- ---------------------------------------------------------------------------
WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20260102-OPEN01', '2026-01-02', 'Opening capital contribution', 'MANUAL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1010', 'Opening bank balance', 350000.00, 0.00), ('3010', 'Owner capital', 0.00, 350000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20260110-EQUIP1', '2026-01-10', 'Office equipment for activation sites', 'MANUAL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1030', 'Sound & lighting equipment', 45000.00, 0.00), ('1010', 'Bank payment for equipment', 0.00, 45000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261015-INV014', '2026-10-15', 'Invoice INV-2026-014 — Dubai Mall activation (Oct milestone)', 'INVOICE', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base, vat_amount_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr, v.vat
FROM je, (VALUES ('1020', 'Receivable from Emaar Malls', 126000.00, 0.00, 0.00), ('4010', 'Activation revenue', 0.00, 120000.00, 0.00), ('2050', 'Output VAT @ 5%', 0.00, 6000.00, 6000.00)) AS v(code, descr, dr, cr, vat)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261031-WAGES1', '2026-10-31', 'October field staff payroll', 'PAYROLL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('5010', 'Promoter fees — October', 32000.00, 0.00), ('1010', 'Bank transfer — payroll', 0.00, 32000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261105-RCPT01', '2026-11-05', 'Customer receipt — INV-2026-014', 'PAYMENT', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1010', 'Bank receipt from Emaar Malls', 126000.00, 0.00), ('1020', 'Settle receivable', 0.00, 126000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261112-INV021', '2026-11-12', 'Invoice INV-2026-021 — Abu Dhabi F1 Fan Zone', 'INVOICE', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base, vat_amount_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr, v.vat
FROM je, (VALUES ('1020', 'Receivable from Yas Marina Circuit', 84000.00, 0.00, 0.00), ('4010', 'Fan zone activation revenue', 0.00, 80000.00, 0.00), ('2050', 'Output VAT @ 5%', 0.00, 4000.00, 4000.00)) AS v(code, descr, dr, cr, vat)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261118-SUPPL1', '2026-11-18', 'Activation materials — Dubai Mall', 'BILL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('5030', 'Branded activation materials', 12000.00, 0.00), ('2020', 'Payable to Gulf Expo Supplies', 0.00, 12000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261130-WAGES2', '2026-11-30', 'November field staff payroll', 'PAYROLL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('5010', 'Promoter fees — November', 36000.00, 0.00), ('1010', 'Bank transfer — payroll', 0.00, 36000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261205-INV028', '2026-12-05', 'Invoice INV-2026-028 — Sharjah Expo brand pop-up', 'INVOICE', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base, vat_amount_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr, v.vat
FROM je, (VALUES ('1020', 'Receivable from Expo Centre Sharjah', 63000.00, 0.00, 0.00), ('4010', 'Pop-up activation revenue', 0.00, 60000.00, 0.00), ('2050', 'Output VAT @ 5%', 0.00, 3000.00, 3000.00)) AS v(code, descr, dr, cr, vat)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261208-SUPPL2', '2026-12-08', 'Vendor payment — activation materials', 'PAYMENT', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('2020', 'Settle Gulf Expo Supplies', 12000.00, 0.00), ('1010', 'Bank transfer', 0.00, 12000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261212-RCPT02', '2026-12-12', 'Customer receipt — INV-2026-021', 'PAYMENT', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1010', 'Bank receipt from Yas Marina Circuit', 84000.00, 0.00), ('1020', 'Settle receivable', 0.00, 84000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000001', 'JE-20261215-WAGES3', '2026-12-15', 'December field staff payroll (part 1)', 'PAYROLL', 'AED', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000001', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('5010', 'Promoter fees — December', 18000.00, 0.00), ('1010', 'Bank transfer — payroll', 0.00, 18000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000001' AND a.code = v.code;

-- ---------------------------------------------------------------------------
-- Manual journal entries — NexLedger Consulting (USD)
-- ---------------------------------------------------------------------------
WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000002', 'JE-20260105-OPEN01', '2026-01-05', 'Opening capital contribution', 'MANUAL', 'USD', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000002', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1010', 'Opening bank balance', 80000.00, 0.00), ('3010', 'Owner capital', 0.00, 80000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000002' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000002', 'JE-20261110-INV001', '2026-11-10', 'Invoice INV-2026-001 — November retainer, Gulf Logistics Group', 'INVOICE', 'USD', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base, vat_amount_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000002', a.id, v.descr, v.dr, v.cr, v.dr, v.cr, v.vat
FROM je, (VALUES ('1020', 'Receivable from Gulf Logistics Group', 21000.00, 0.00, 0.00), ('4010', 'Retainer revenue', 0.00, 20000.00, 0.00), ('2050', 'Output VAT @ 5%', 0.00, 1000.00, 1000.00)) AS v(code, descr, dr, cr, vat)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000002' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000002', 'JE-20261125-CONT01', '2026-11-25', 'Contractor fees — November', 'BILL', 'USD', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000002', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('5010', 'Associate consultant fees', 6500.00, 0.00), ('1010', 'Bank transfer', 0.00, 6500.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000002' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000002', 'JE-20261201-RCPT01', '2026-12-01', 'Customer receipt — INV-2026-001', 'PAYMENT', 'USD', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000002', a.id, v.descr, v.dr, v.cr, v.dr, v.cr
FROM je, (VALUES ('1010', 'Bank receipt from Gulf Logistics Group', 21000.00, 0.00), ('1020', 'Settle receivable', 0.00, 21000.00)) AS v(code, descr, dr, cr)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000002' AND a.code = v.code;

WITH je AS (
    INSERT INTO public.journal_entries (entity_id, entry_number, entry_date, description, reference_type, currency, exchange_rate, status, created_by)
    VALUES ('a0000000-0000-4000-8000-000000000002', 'JE-20261206-INV002', '2026-12-06', 'Invoice INV-2026-002 — December retainer, Gulf Logistics Group', 'INVOICE', 'USD', 1, 'posted', '11111111-1111-4111-8111-111111111111')
    RETURNING id
)
INSERT INTO public.journal_lines (journal_entry_id, entity_id, account_id, description, debit_amount, credit_amount, debit_base, credit_base, vat_amount_base)
SELECT je.id, 'a0000000-0000-4000-8000-000000000002', a.id, v.descr, v.dr, v.cr, v.dr, v.cr, v.vat
FROM je, (VALUES ('1020', 'Receivable from Gulf Logistics Group', 15750.00, 0.00, 0.00), ('4010', 'Retainer revenue', 0.00, 15000.00, 0.00), ('2050', 'Output VAT @ 5%', 0.00, 750.00, 750.00)) AS v(code, descr, dr, cr, vat)
JOIN public.chart_of_accounts a ON a.entity_id = 'a0000000-0000-4000-8000-000000000002' AND a.code = v.code;

-- ---------------------------------------------------------------------------
-- Expense claims (approved ones trigger automatic journal posting)
-- ---------------------------------------------------------------------------
INSERT INTO public.expense_claims (
    id, entity_id, project_id, submitted_by, expense_account_id, title, merchant_name,
    expense_date, currency, exchange_rate, gross_amount, vat_amount, receipt_path, status, created_at
) VALUES
    ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
     '33333333-3333-4333-8333-333333333333',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5020'),
     'Taxi to Dubai Mall activation', 'Careem', '2026-12-10', 'AED', 1, 250.00, 11.90,
     'a0000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333/receipt-careem.jpg',
     'submitted', '2026-12-20T09:14:00+04:00'),
    ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
     '33333333-3333-4333-8333-333333333333',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5030'),
     'Event materials — printing', 'Al Noor Printing', '2026-12-05', 'AED', 1, 1260.00, 60.00,
     'a0000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333/receipt-printing.jpg',
     'submitted', '2026-12-06T11:30:00+04:00'),
    ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
     '44444444-4444-4444-8444-444444444444',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5020'),
     'Site transport & parking', 'Salik & RTA', '2026-11-22', 'AED', 1, 180.00, 0.00,
     'a0000000-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444444/receipt-salik.jpg',
     'submitted', '2026-11-23T08:05:00+04:00'),
    ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003',
     '33333333-3333-4333-8333-333333333333',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5040'),
     'Crew lunch — Sharjah Expo', 'Talabat', '2026-11-20', 'AED', 1, 420.00, 20.00,
     'a0000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333/receipt-talabat.jpg',
     'submitted', '2026-11-21T13:45:00+04:00'),
    ('b0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
     '44444444-4444-4444-8444-444444444444',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5020'),
     'Fuel reimbursement', 'ADNOC', '2026-11-15', 'AED', 1, 310.00, 14.76,
     NULL, 'submitted', '2026-11-16T19:20:00+04:00'),
    ('b0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
     '44444444-4444-4444-8444-444444444444',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5020'),
     'Metro & taxi — Yas Marina', 'Careem', '2026-12-14', 'AED', 1, 145.00, 6.90,
     'a0000000-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444444/receipt-careem-2.jpg',
     'submitted', '2026-12-21T18:02:00+04:00'),
    ('b0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
     '33333333-3333-4333-8333-333333333333',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000001' AND code = '5040'),
     'Activation crew water & ice', 'Zoom', '2026-12-16', 'AED', 1, 95.00, 4.52,
     'a0000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333/receipt-zoom.jpg',
     'submitted', '2026-12-21T20:40:00+04:00'),
    ('b0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000004',
     '22222222-2222-4222-8222-222222222222',
     (SELECT id FROM public.chart_of_accounts WHERE entity_id = 'a0000000-0000-4000-8000-000000000002' AND code = '5020'),
     'Client workshop venue deposit', 'Emirates Golf Club', '2026-12-11', 'USD', 1, 525.00, 25.00,
     NULL, 'submitted', '2026-12-12T10:10:00+04:00')
ON CONFLICT (id) DO NOTHING;

-- Approve -> auto-posts a balanced double-entry journal via trigger
UPDATE public.expense_claims
SET status = 'approved', reviewed_by = '22222222-2222-4222-8222-222222222222', reviewed_at = '2026-12-06T15:00:00+04:00'
WHERE id = 'b0000000-0000-4000-8000-000000000002';

UPDATE public.expense_claims
SET status = 'approved', reviewed_by = '22222222-2222-4222-8222-222222222222', reviewed_at = '2026-11-23T10:00:00+04:00'
WHERE id = 'b0000000-0000-4000-8000-000000000003';

UPDATE public.expense_claims
SET status = 'approved', reviewed_by = '22222222-2222-4222-8222-222222222222', reviewed_at = '2026-11-21T16:00:00+04:00'
WHERE id = 'b0000000-0000-4000-8000-000000000004';

-- Paid claim (finance admin settles the staff payable)
UPDATE public.expense_claims
SET status = 'paid', reviewed_by = '11111111-1111-4111-8111-111111111111', reviewed_at = '2026-11-28T12:00:00+04:00'
WHERE id = 'b0000000-0000-4000-8000-000000000003';

-- Rejected claim
UPDATE public.expense_claims
SET status = 'rejected', reviewed_by = '22222222-2222-4222-8222-222222222222', reviewed_at = '2026-11-17T09:30:00+04:00',
    rejection_reason = 'Receipt is missing the vehicle plate number. Please resubmit with the trip log attached.'
WHERE id = 'b0000000-0000-4000-8000-000000000005';

-- ---------------------------------------------------------------------------
-- Workforce shifts & GPS attendance
-- ---------------------------------------------------------------------------
INSERT INTO public.workforce_shifts (
    entity_id, project_id, staff_id, shift_date, start_time, end_time, status,
    clock_in_at, clock_in_lat, clock_in_lng, clock_out_at, clock_out_lat, clock_out_lng,
    sales_reported, field_notes
) VALUES
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333',
     '2026-12-18', '2026-12-18T09:00:00+04:00', '2026-12-18T17:00:00+04:00', 'completed',
     '2026-12-18T09:01:00+04:00', 25.1972, 55.2744, '2026-12-18T17:05:00+04:00', 25.1972, 55.2744,
     18500.00, 'Strong footfall in the evening; 2 demo units sold.'),
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333',
     '2026-12-22', '2026-12-22T09:00:00+04:00', '2026-12-22T17:00:00+04:00', 'checked_in',
     '2026-12-22T08:58:00+04:00', 25.1974, 55.2741, NULL, NULL, NULL,
     0.00, 'Checked in at the main atrium stand.'),
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444',
     '2026-12-22', '2026-12-22T14:00:00+04:00', '2026-12-22T22:00:00+04:00', 'scheduled',
     NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 'Report to the North Gate supervisor.'),
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444',
     '2026-12-20', '2026-12-20T14:00:00+04:00', '2026-12-20T22:00:00+04:00', 'completed',
     '2026-12-20T13:55:00+04:00', 24.4675, 54.6033, '2026-12-20T22:03:00+04:00', 24.4675, 54.6033,
     12400.00, 'Fan zone booth restocked twice.'),
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333',
     '2026-12-24', '2026-12-24T10:00:00+04:00', '2026-12-24T18:00:00+04:00', 'scheduled',
     NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 'Sharjah Expo Hall 3 — pop-up stand.'),
    ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444',
     '2026-12-17', '2026-12-17T14:00:00+04:00', '2026-12-17T22:00:00+04:00', 'cancelled',
     NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 'Event postponed due to weather.')
ON CONFLICT DO NOTHING;
