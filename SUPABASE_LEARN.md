# Supabase, Step by Step — a fresher's guide to building NexLedger's backend

> **Who this is for:** you — learning Supabase by actually building the backend of this project.
> **What you'll end up with:** a real Supabase project (cloud, free tier) containing every table, enum, function, RPC, trigger, view, RLS policy, storage bucket and realtime subscription NexLedger needs — plus all the dummy data (Pulse Event Activations, NexLedger Consulting, seeded journals, claims, shifts, demo users) loaded **directly into Supabase**.
> **Time needed:** 45–60 minutes for the first pass. No CLI, no Docker, no coding required — just copy/paste into the Supabase SQL Editor.
> **Rule of this file:** the web app has **no browser demo backend at all**. Every row it reads and writes comes from Supabase. If the project in this guide is not connected, the app shows a "Supabase not configured" banner on the login screen.

---

## Table of contents

1. [The big picture (read this first)](#1-the-big-picture-read-this-first)
2. [Create your Supabase project](#2-create-your-supabase-project)
3. [Run the 5 migration files, one at a time](#3-run-the-5-migration-files-one-at-a-time)
4. [Load the dummy data (`seed.sql`) directly into Supabase](#4-load-the-dummy-data-seedsql-directly-into-supabase)
5. [Connect the web app to Supabase](#5-connect-the-web-app-to-supabase)
6. [Add more dummy data directly in Supabase (cookbook)](#6-add-more-dummy-data-directly-in-supabase-cookbook)
7. [See RLS with your own eyes (role playground)](#7-see-rls-with-your-own-eyes-role-playground)
8. [How the web app uses each piece](#8-how-the-web-app-uses-each-piece)
9. [Everyday Supabase Dashboard tour](#9-everyday-supabase-dashboard-tour)
10. [Troubleshooting](#10-troubleshooting)
11. [Reset / clean up](#11-reset--clean-up)
12. [What to learn next (exercises)](#12-what-to-learn-next-exercises)
13. [Glossary](#13-glossary)

---

## 1. The big picture (read this first)

### The shape of the data

NexLedger is multi-tenant: one database, many companies ("entities"). Everything hangs off an entity.

```
auth.users  (managed by Supabase Auth: email + password)
   │  1:1  (trigger creates the row automatically on sign-up)
   ▼
profiles ──< entity_members >── entities ──< chart_of_accounts
                                  │               │
                                  │               ├──< journal_lines >── journal_entries
                                  │               │
                                  ├──< projects   │
                                  │      │        │
                                  ├──< workforce_shifts
                                  │
                                  ├──< expense_claims  ──(on approval, trigger posts)→ journal_entries
                                  │
                                  └──< audit_logs   (written automatically by triggers)
```

The **ledger** is the heart of it:

- `journal_entries` = the header of one accounting event (date, description, currency, exchange rate, status `posted`).
- `journal_lines` = the debit/credit rows of that event. Every entry must have **total debits = total credits**. That rule is enforced inside the `post_journal_entry()` function.
- `chart_of_accounts` = the list of accounts (Bank 1010, AR 1020, Input VAT 1050, Staff Payable 2010, AP 2020, Output VAT 2050, Equity 3010, Revenue 4010, Wages 5010, Travel 5020, Supplies 5030).
- Reports (`view_trial_balance`, `view_profit_and_loss`, `view_vat_summary`, `view_balance_sheet`) are **views** — saved SELECT queries that compute the statements live from posted journal lines. There is no "reports table" to keep in sync.

### The concepts you are about to touch

| Concept | One-line meaning | Where it lives in this repo |
| --- | --- | --- |
| **Table** | A spreadsheet-like grid of rows (Postgres). | `0001_schema.sql` |
| **Enum** | A column that only accepts a fixed list of words, e.g. `claim_status = 'submitted' \| 'approved' \| …` | `0001_schema.sql` |
| **Foreign key** | A column that must point to an existing row in another table (e.g. `journal_lines.entity_id → entities.id`). | `0001_schema.sql` |
| **Trigger** | A function Postgres runs *automatically* when a row is inserted/updated/deleted. Two jobs here: auto-create a profile for new auth users, and **auto-post a journal when a claim becomes `approved`**. Also writes the audit log. | `0001`, `0003` |
| **RLS (Row-Level Security)** | Postgres feature: each row is checked against policies, so a field-staff user literally cannot SELECT another entity's ledger — the database returns 0 rows, not an error. | `0002_rls.sql` |
| **Policy** | One rule for RLS, e.g. "members of this entity can view its accounts". Policies are OR-ed together (permissive). | `0002_rls.sql` |
| **View** | A stored SELECT query you read like a table. `view_trial_balance` sums posted lines per account. | `0004_views.sql` |
| **Function** | Reusable SQL/PLpgSQL logic stored in the database. | `0001`, `0002`, `0003` |
| **RPC** | A function the web/mobile app calls over HTTP through Supabase's auto-generated API: `supabase.rpc('post_journal_entry', {...})`. | `0003_rpc_triggers.sql` |
| **Storage bucket** | File storage (S3-like) for receipt photos/PDFs. Private bucket `receipts`, accessed with short-lived signed URLs. | `0005_storage_realtime.sql` |
| **Realtime** | Supabase pushes row changes to subscribed browsers over WebSockets. | `0005_storage_realtime.sql` |
| **Seed** | Dummy/sample data inserted into the database for development. | `seed.sql` |

### How permission works (the single most important idea)

```
Browser (Next.js app)  ──uses anon key + the logged-in user's JWT──►  Supabase API (PostgREST / Storage / Realtime)
                                                                              │
                                                                              ▼
                                                               Postgres role: `authenticated`
                                                                              │
                                                                              ▼
                                                         RLS policies decide which rows are visible / writable
                                                         (auth.uid() = the logged-in user's UUID)
```

- The **anon key** is safe to put in the browser. It only identifies the project; it grants no data by itself. All protection comes from the user's JWT + RLS.
- The **service_role key** bypasses RLS. **Never** put it in a browser app. This project never uses it.
- When you paste SQL into the **Supabase SQL Editor**, you are running as the `postgres` role — the table owner — which **bypasses RLS**. That's why later in section 7 we "impersonate" a user to actually test RLS.

---

## 2. Create your Supabase project

1. Go to <https://supabase.com> → sign in → **New project**.
   - **Name:** `nexledger` (anything you like).
   - **Database password:** generate one and save it somewhere safe (you'll rarely need it with the SQL Editor, but keep it).
   - **Region:** pick the one closest to you (e.g. Middle East / Frankfurt / Mumbai).
   - Plan: **Free** is plenty.
2. Wait 1–2 minutes for provisioning.
3. Collect two values from **Project Settings** (gear icon, bottom-left):
   - **Project URL** → looks like `https://abcdefghijkl.supabase.co`
   - **anon / public key** → a long string starting with `eyJ…` (or `sb_publishable_…` in newer projects).
     - Found under **Project Settings → API** (older dashboards) or **Project Settings → API Keys** (newer dashboards). The "Connect" button at the top of the project also shows both values for the Next.js framework.
4. Open **SQL Editor** in the left sidebar → **New query**. This is where everything below happens.
5. Check you're in the right project: the SQL Editor's query has a **Run** button (or `Ctrl/Cmd + Enter`) and results appear below the editor.

> ⚠️ Never paste the `service_role` / `secret` key into the web app's `.env.local`. Only the URL + anon (publishable) key go there.

---

## 3. Run the 5 migration files, one at a time

The SQL lives in `packages/database/supabase/migrations/`. Run them **in filename order**. Each file is a "migration": a step that builds the database up.

For every step: **SQL Editor → New query → open the file from your editor → copy ALL of it → paste → Run**. A green "Success. No rows returned" is what you want. Then run the verification query in a new query tab.

> 💡 Even though each file is written to be forgiving on re-run (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`), **order matters** on the first run: `0002` needs the tables from `0001`, `0003` needs both, `0004` needs the tables, `0005` needs the helper functions from `0002`.

### Step 1 — `20260101000001_schema.sql` — tables, enums, audit trigger

**What it creates**

- 5 enum types: `entity_role`, `account_type`, `journal_status`, `claim_status`, `shift_status`.
- 10 tables: `profiles`, `entities`, `entity_members`, `chart_of_accounts`, `journal_entries`, `journal_lines`, `projects`, `workforce_shifts`, `expense_claims`, `audit_logs`.
- `handle_new_user()` + trigger `on_auth_user_created` on `auth.users`: the moment a user signs up (or you insert into `auth.users` in the seed), a matching row appears in `public.profiles` automatically.
- `log_audit_event()` + audit triggers on `journal_entries` and `expense_claims`: every INSERT/UPDATE writes a JSONB before/after snapshot into `audit_logs`.

**Why it's written that way — three things worth knowing**

- `gen_random_uuid()` is built into PostgreSQL 13+, so no `uuid-ossp` extension is needed for primary keys.
- `ON DELETE CASCADE` on foreign keys means deleting an entity deletes its accounts, journals, claims, etc. automatically. `ON DELETE RESTRICT` on `journal_lines.account_id` means you cannot delete an account that still has postings.
- `log_audit_event()` branches on `TG_OP` before reading `OLD` or `NEW`. Inside an INSERT trigger `OLD` is **not assigned**, and inside a DELETE trigger `NEW` is not assigned — touching them raises `record "old" is not assigned yet`. Branching first avoids that.

**Verify**

```sql
-- Should return 10 rows
select table_name
from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE'
order by table_name;

-- Should return 5 enums with their allowed values
select t.typname as enum_name,
       string_agg(e.enumlabel, ', ' order by e.enumsortorder) as allowed_values
from pg_type t
join pg_enum e on e.enumtypid = t.oid
where t.typnamespace = 'public'::regnamespace
group by t.typname
order by t.typname;
```

Expected tables: `audit_logs, chart_of_accounts, entities, entity_members, expense_claims, journal_entries, journal_lines, profiles, projects, workforce_shifts`.

---

### Step 2 — `20260101000002_rls.sql` — helper functions + Row-Level Security

**What it creates**

- Two helper functions used by nearly every policy:
  - `is_entity_member(p_entity_id uuid)` → "is the current user (`auth.uid()`) an active member of this entity?"
  - `has_entity_role(p_entity_id uuid, p_roles entity_role[])` → "does the current user have one of these roles in this entity?"
  - Both are `SECURITY DEFINER`: they run with the owner's rights, which is what stops a policy on `entity_members` from calling itself in an infinite loop.
- Enables RLS on all 10 tables and creates 20 policies.

**The policy cheat-sheet**

| Table | Who can read | Who can write |
| --- | --- | --- |
| `profiles` | yourself + people who share an entity with you | update your own row only |
| `entities` | members (and the creator) | any signed-in user can create one with themselves as `created_by` |
| `entity_members` | members of the entity | owners & finance admins |
| `chart_of_accounts` | members | owners & finance admins |
| `journal_entries` / `journal_lines` | owners, finance admins, project managers | owners & finance admins (lines are written by the `post_journal_entry` RPC) |
| `projects` | members | owners, finance admins, project managers |
| `workforce_shifts` | staff see **their own** shifts; managers/admins see all | staff can update their own shift (clock in/out); managers/admins manage all |
| `expense_claims` | staff see **their own** claims; managers/admins see all | members can insert their own claim with status `draft`/`submitted`; owners, finance admins, project managers can update (approve/reject/mark paid) |
| `audit_logs` | owners & finance admins only | **nobody** — there is no INSERT/UPDATE/DELETE policy, and the trigger writes as the definer; rows are append-only |

> **The golden rule of RLS:** once RLS is enabled on a table, a non-owner role gets **nothing** unless a policy allows it. "No policy" = "denied".

**Verify**

```sql
-- Should return 10 rows, every one with rowsecurity = true
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- Policy count per table (total should be 20)
select tablename, count(*) as policies
from pg_policies
where schemaname = 'public'
group by tablename
order by tablename;
```

---

### Step 3 — `20260101000003_rpc_triggers.sql` — RPCs + the auto-posting trigger

**What it creates**

1. **`post_journal_entry(p_entity_id, p_entry_date, p_description, p_currency, p_exchange_rate, p_lines jsonb, p_reference_type default 'MANUAL', p_reference_id default null) → uuid`**
   - Checks the caller is an owner or finance admin of the entity.
   - Requires at least 2 lines and a positive exchange rate.
   - Generates an entry number like `JE-20261220-A1B2C3`, inserts the header with status `'posted'`.
   - Loops over the JSON array of lines, converts each amount to base currency (`amount × exchange_rate`), inserts `journal_lines`.
   - **Raises an exception if total debits ≠ total credits** (or if they are zero). Because PL/pgSQL functions run in a transaction, the exception rolls back the header and all lines — a half-posted entry is impossible.
   - Returns the new journal entry's UUID.

2. **`create_entity_with_default_coa(p_name, p_base_currency default 'AED', p_trn_number default null, p_legal_name default null, p_country_code default 'AE', p_default_vat_rate default 5.00) → uuid`**
   - Inserts the entity, adds the caller to `entity_members` as `owner`, inserts the 11 standard accounts, returns the entity UUID.
   - This is what the "Create my first entity" button calls.

3. **`auto_post_approved_expense()` + trigger `trg_auto_post_expense_claim` (BEFORE UPDATE on `expense_claims`)**
   - Fires when `status` changes to `'approved'` and `journal_entry_id IS NULL`.
   - Builds a balanced journal: **Dr Expense (net) + Dr Input VAT 1050 (VAT) = Cr Staff Reimbursements Payable 2010 (gross)**.
   - Writes the journal id back into `NEW.journal_entry_id` and stamps `NEW.reviewed_at`.
   - It is a BEFORE trigger precisely because it needs to modify the row being updated (`NEW.journal_entry_id := v_entry_id`).

> **Why the `OLD.status <> 'approved'` check matters:** it makes the trigger idempotent. Updating an already-approved claim (e.g. approving → paid) does not post a second journal.

**Verify**

```sql
-- Should list 7 functions in the public schema
select p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
where p.pronamespace = 'public'::regnamespace
order by p.proname;

-- Triggers on our tables (5 rows: 2 audit triggers × INSERT+UPDATE, 1 auto-post)
select event_object_table as table_name, trigger_name, action_timing, event_manipulation
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;
```

Expected functions: `auto_post_approved_expense`, `create_entity_with_default_coa`, `handle_new_user`, `has_entity_role`, `is_entity_member`, `log_audit_event`, `post_journal_entry`.

---

### Step 4 — `20260101000004_views.sql` — live reports

**What it creates (4 views)**

| View | What it returns |
| --- | --- |
| `view_trial_balance` | One row per account (`account_id`, `code`, `account_name`, `account_type`, `total_debit`, `total_credit`, `net_balance`) — only from journal entries with status `'posted'`. |
| `view_profit_and_loss` | Per month + revenue/expense account: `period_month`, `category`, `code`, `account_name`, `amount_base`. |
| `view_vat_summary` | Per month: `output_vat_payable` (account tag `OUTPUT_VAT`, 2050), `input_vat_recoverable` (tag `INPUT_VAT`, 1050), `net_vat_due = output − input`. |
| `view_balance_sheet` | Asset / liability / equity balances (non-zero only), derived from the trial balance. |

All four use `WITH (security_invoker = true)`: the view runs with the **caller's** permissions, so the RLS policies on the underlying tables still apply. Without that option a view owned by `postgres` would leak every entity's numbers.

**Verify**

```sql
-- Should return 4 view names
select table_name
from information_schema.views
where table_schema = 'public'
order by table_name;

-- Should return 0 rows for now (no accounts yet) — proves the view compiles
select * from public.view_trial_balance;
```

---

### Step 5 — `20260101000005_storage_realtime.sql` — receipts bucket, realtime, grants

**What it creates**

- A **private** storage bucket `receipts` (`public = false`).
- Two storage policies on `storage.objects`:
  - **INSERT (upload):** only signed-in users, only into `receipts/{entity_id}/{user_id}/…`, where `entity_id` is an entity they belong to and the folder equals their own `auth.uid()`. The UUID regex check stops malformed folder names from crashing the cast.
  - **SELECT (view / signed URL):** the uploader, or an owner / finance admin / project manager of that entity.
- Adds `expense_claims`, `workforce_shifts`, `journal_entries` to the `supabase_realtime` publication (idempotent `DO` block).
- Explicit `GRANT`s for the `authenticated` role (SELECT/INSERT/UPDATE/DELETE on tables, EXECUTE on functions). Supabase normally grants these automatically; writing them out makes the security model explicit. `anon` gets nothing.

**Verify**

```sql
-- 1 row: receipts | receipts | false
select id, name, public from storage.buckets where id = 'receipts';

-- Storage policies (2 + any Supabase defaults)
select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects';

-- Should list expense_claims, journal_entries, workforce_shifts
select tablename
from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public'
order by tablename;
```

🎉 Your schema is complete. Tables exist but are empty — now add the dummy data.

---

## 4. Load the dummy data (`seed.sql`) directly into Supabase

Open `packages/database/supabase/seed.sql`, copy **everything**, paste into a new SQL Editor query and press **Run**. It should finish with "Success" in a couple of seconds.

### What the seed does, in order

1. **Auth users** — inserts 4 users directly into `auth.users` with hashed passwords (`Demo@1234`) and a matching `auth.identities` row, so Supabase Auth can sign them in. The `on_auth_user_created` trigger from step 1 automatically creates their `public.profiles` rows.
2. **Entities & members** — `Pulse Event Activations` (AED) and `NexLedger Consulting` (USD), plus 6 memberships.
3. **Chart of accounts** — 11 default accounts for each entity + 2 extra for Pulse (`1030` Equipment, `5040` Staff Welfare).
4. **Projects** — 4 projects/campaigns with GPS coordinates and budgets.
5. **Manual journals** — 12 entries for Pulse (opening capital, equipment purchase, three VAT invoices, three payroll runs, supplier bill + payment, two customer receipts) and 5 for Consulting. Each uses a `WITH je AS (INSERT … RETURNING id) INSERT INTO journal_lines …` pattern to keep header + lines together.
6. **Expense claims** — 8 claims in `submitted` state…
7. **…then 5 updates**: three are set to `approved` (the **trigger from step 3 fires and auto-posts a journal for each**), one is then marked `paid`, one is `rejected` with a reason.
8. **Workforce shifts** — 6 shifts around 17–24 Dec 2026 (completed, checked-in, scheduled, cancelled) with GPS clock-in/out and reported sales.

### Verify the dummy data landed

Run these one by one. Expected values assume you ran the seed exactly as shipped (nothing else added yet).

```sql
-- A) Row counts — expected: 2, 6, 24, 4, 8, 20, 6, >0
select
  (select count(*) from public.entities)          as entities,         -- 2
  (select count(*) from public.entity_members)    as members,          -- 6
  (select count(*) from public.chart_of_accounts) as accounts,         -- 24 (13 Pulse + 11 Consulting)
  (select count(*) from public.projects)          as projects,         -- 4
  (select count(*) from public.expense_claims)    as claims,           -- 8
  (select count(*) from public.journal_entries)   as journal_entries,  -- 20 (17 manual + 3 auto-posted)
  (select count(*) from public.workforce_shifts)  as shifts,           -- 6
  (select count(*) from public.audit_logs)        as audit_rows;       -- 33 (20 journals + 8 claim inserts + 5 claim updates)
```

```sql
-- B) Trial balance totals must tie — expected: 989860.00 | 989860.00
select round(sum(total_debit), 2) as total_debit,
       round(sum(total_credit), 2) as total_credit,
       round(sum(total_debit) - sum(total_credit), 2) as difference_should_be_zero
from public.view_trial_balance
where entity_id = 'a0000000-0000-4000-8000-000000000001';  -- Pulse
```

```sql
-- C) VAT summary (Pulse): output 13000, input 80, net payable 12920 across Oct/Nov/Dec
select vat_period, output_vat_payable, input_vat_recoverable, net_vat_due
from public.view_vat_summary
where entity_id = 'a0000000-0000-4000-8000-000000000001'
order by vat_period;
```

```sql
-- D) P&L for Pulse: revenue 260000, expenses 99780 → net profit 160220
select category, sum(amount_base) as total
from public.view_profit_and_loss
where entity_id = 'a0000000-0000-4000-8000-000000000001'
group by category;
```

```sql
-- E) The three auto-posted claim journals, linked back to their claims
select c.title, c.status, j.entry_number, j.reference_type, j.description
from public.expense_claims c
join public.journal_entries j on j.id = c.journal_entry_id
order by c.id;
```

```sql
-- F) Drill into one auto-posted journal — expected:
--    Dr 5030 Event Supplies 1200.00 / Dr 1050 Input VAT 60.00 / Cr 2010 Staff Payable 1260.00
select a.code, a.name, l.debit_amount, l.credit_amount
from public.journal_lines l
join public.chart_of_accounts a on a.id = l.account_id
join public.journal_entries j on j.id = l.journal_entry_id
where j.description = 'Approved Expense Claim: Event materials — printing';
```

### Things to know about this seed

- **It is for development / staging only.** It inserts rows straight into `auth.users` with a known password. On a real production project, create users through Supabase Auth (sign-up in the app or Dashboard → Authentication → Users → **Add user** → "Auto Confirm User") and create entities from the app.
- **Receipts:** `receipt_path` values like `a000…0001/3333…3333/receipt-careem.jpg` are only *paths*. There are no image files inside the Storage bucket yet — the app shows "Receipt unavailable" for these seeded claims until you upload one from the app (submit a new claim with a receipt to see upload + signed URL preview in action).
- **Safe to re-run:** inserts use `ON CONFLICT DO NOTHING`; the approval updates won't post duplicate journals because the trigger ignores rows that are already `approved`.
- **Don't want the full seed?** You can skip it entirely — the web app's onboarding creates an entity with its default chart of accounts for any user you sign up. Section 6 shows how to add individual pieces of dummy data by hand.

---

## 5. Connect the web app to Supabase

1. In the repo, create the file `apps/web/.env.local` (it is git-ignored):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
   # Older projects use the anon key name instead:
   # NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   ```

2. Restart the dev server (`Ctrl+C`, then `npm run dev`). Next.js only reads env vars at start-up.
3. Open <http://localhost:3000/login>. The top-right badge should say **Supabase connected**.
4. Sign in with a seeded account:

   | Email | Password | Role in Pulse (AED) | Role in Consulting (USD) |
   | --- | --- | --- | --- |
   | `aisha@nexledger.demo` | `Demo@1234` | Owner | Owner |
   | `omar@nexledger.demo` | `Demo@1234` | Project Manager | Finance Admin |
   | `priya@nexledger.demo` | `Demo@1234` | Field Staff | — |
   | `daniel@nexledger.demo` | `Demo@1234` | Field Staff | — |

5. You should see Pulse Event Activations with the seeded KPIs, charts, approval queue, ledger, reports (Trial balance AED 989,860.00, Net profit AED 160,220.00, Net VAT AED 12,920.00) and audit trail.

**Quick proof the whole loop works end-to-end**

1. Sign in as **Priya** → **Dashboard → Submit expense claim** → fill it in, attach a small image → **Submit for approval**. (This uploads to the `receipts` bucket and inserts a row into `expense_claims`.)
2. Sign out → sign in as **Omar** → **Approvals** → open the claim → check the receipt preview loads (signed URL) → **Approve & post to ledger**.
3. Open **General Ledger** → the new `Auto · Expense claim` entry is there. Open **Reports** → the VAT and P&L numbers moved. Open **Audit Trail** as **Aisha** → the claim + journal events with before/after JSON are recorded.

If the login screen says **Supabase not configured**: `.env.local` is in the wrong folder (it must be `apps/web/.env.local`), a variable name has a typo, or you didn't restart the server.

---

## 6. Add more dummy data directly in Supabase (cookbook)

Sometimes you want one more project, one more journal, one more claim — without re-running the whole seed.

### First: the "pretend to be a user" trick

The SQL Editor runs as `postgres` (bypasses RLS, and `auth.uid()` is `NULL`). Functions like `create_entity_with_default_coa()` and `post_journal_entry()` need a logged-in user, and to test RLS you need the `authenticated` role. So we start a transaction, switch role, and set the JWT claims that `auth.uid()` reads:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims',
                  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

-- ... your statement(s) here, acting as Aisha ...

rollback;   -- testing: nothing is saved.  Change to `commit;` to keep the change.
```

`"sub"` is the user's UUID. The UUIDs in the seed are:

| User | UUID |
| --- | --- |
| Aisha Khan (Owner) | `11111111-1111-4111-8111-111111111111` |
| Omar Hassan (Project Manager / Finance Admin) | `22222222-2222-4222-8222-222222222222` |
| Priya Nair (Field Staff) | `33333333-3333-4333-8333-333333333333` |
| Daniel Okafor (Field Staff) | `44444444-4444-4444-8444-444444444444` |
| Pulse Event Activations (entity) | `a0000000-0000-4000-8000-000000000001` |
| NexLedger Consulting (entity) | `a0000000-0000-4000-8000-000000000002` |

> If you prefer a GUI: **Table Editor** lets you browse/edit any table as `postgres` (RLS bypassed). Great for looking at rows, less good for learning what the app really does — the app always goes through the API with a real user.

### Recipe 1 — Create an entity for Aisha through the RPC

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select public.create_entity_with_default_coa(
  p_name             => 'Atlas Events',
  p_base_currency    => 'AED',
  p_trn_number       => '100123456700003',
  p_legal_name       => 'Atlas Events LLC',
  p_country_code     => 'AE',
  p_default_vat_rate => 5
) as new_entity_id;

commit;
```

Then check that it also created the owner membership and the 11 accounts:

```sql
select e.name, m.role, count(a.id) as accounts
from public.entities e
join public.entity_members m on m.entity_id = e.id
join public.chart_of_accounts a on a.entity_id = e.id
where e.name = 'Atlas Events'
group by e.name, m.role;
-- expected: Atlas Events | owner | 11
```

### Recipe 2 — Add a project (works as any member; do it as Omar, a Project Manager)

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

insert into public.projects (entity_id, name, client_name, location_name, budget_amount)
values ('a0000000-0000-4000-8000-000000000001',
        'Jumeirah Beach Road Sampling', 'Unilever Gulf', 'Kite Beach, Dubai', 40000)
returning id, name, budget_amount;
commit;
```

### Recipe 3 — Post a manual journal with `post_journal_entry`

Balanced example: a client invoice for 10,000 + 5% VAT = 10,500 → Dr Accounts Receivable 10,500, Cr Revenue 10,000, Cr Output VAT 500. Run as Aisha.

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select public.post_journal_entry(
  p_entity_id     => 'a0000000-0000-4000-8000-000000000001',
  p_entry_date    => '2026-12-20',
  p_description   => 'Manual test — client invoice with 5% VAT',
  p_currency      => 'AED',
  p_exchange_rate => 1,
  p_lines         => jsonb_build_array(
    jsonb_build_object('account_id',
      (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '1020'),
      'description', 'Receivable from client', 'debit_amount', 10500, 'credit_amount', 0, 'vat_amount', 0),
    jsonb_build_object('account_id',
      (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '4010'),
      'description', 'Revenue', 'debit_amount', 0, 'credit_amount', 10000, 'vat_amount', 0),
    jsonb_build_object('account_id',
      (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '2050'),
      'description', 'Output VAT @ 5%', 'debit_amount', 0, 'credit_amount', 500, 'vat_amount', 500)
  )
) as new_journal_id;

commit;
```

Every line object needs: `account_id`, optional `description`, `debit_amount`, `credit_amount`, `vat_amount`. Amounts are in the **entry currency**; the function multiplies by `p_exchange_rate` to get base amounts.

**Now break it on purpose** — run this as Aisha; it must fail with `Unbalanced Journal Entry: Total Debits (500.00) != Total Credits (400.00)`:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select public.post_journal_entry(
  'a0000000-0000-4000-8000-000000000001', '2026-12-20', 'Unbalanced test', 'AED', 1,
  jsonb_build_array(
    jsonb_build_object('account_id', (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '1010'),
      'debit_amount', 500, 'credit_amount', 0, 'vat_amount', 0),
    jsonb_build_object('account_id', (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '4010'),
      'debit_amount', 0, 'credit_amount', 400, 'vat_amount', 0)
  )
);
rollback;  -- the error already aborted the transaction, but roll back to be tidy
```

### Recipe 4 — Submit a claim as Priya, approve as Omar, watch the trigger

**Step 1 — Priya submits** (gross 105 = net 100 + VAT 5):

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

insert into public.expense_claims
  (entity_id, project_id, submitted_by, expense_account_id, title, merchant_name,
   expense_date, currency, exchange_rate, gross_amount, vat_amount)
values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   '33333333-3333-4333-8333-333333333333',
   (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '5020'),
   'Parking at Dubai Mall', 'Salik', '2026-12-22', 'AED', 1, 105.00, 5.00)
returning id, status, net_amount;
commit;
```

Notice: you don't insert `net_amount` — it's a **generated column** (`gross_amount - vat_amount`) computed by Postgres, and the insert shows `net_amount = 100.00`. `status` defaults to `'submitted'`.

**Step 2 — Omar approves:**

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

update public.expense_claims
set status = 'approved',
    reviewed_by = '22222222-2222-4222-8222-222222222222',
    reviewed_at = now()
where title = 'Parking at Dubai Mall'
returning id, status, journal_entry_id, reviewed_at;
commit;
```

`journal_entry_id` is filled in by the trigger — the claim and journal are now linked.

**Step 3 — Verify (as `postgres`, no impersonation needed):**

```sql
select a.code, a.name, l.debit_amount, l.credit_amount
from public.journal_lines l
join public.chart_of_accounts a on a.id = l.account_id
where l.journal_entry_id = (select journal_entry_id from public.expense_claims where title = 'Parking at Dubai Mall');
-- expected: 5020 Travel 100.00 Dr | 1050 Input VAT 5.00 Dr | 2010 Staff Payable 105.00 Cr
```

**Step 4 — Mark it paid (as Aisha, Finance Admin):**

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
update public.expense_claims set status = 'paid' where title = 'Parking at Dubai Mall';
commit;
```

No second journal is created — the trigger only runs on the transition to `approved`.

> To delete the test claim if you want a clean slate: `delete from public.expense_claims where title = 'Parking at Dubai Mall';` — but the auto-posted journal remains (intentional: posted journals are never silently removed; in accounting you'd post a reversing entry). Delete the journal manually in dev if needed: first `update expense_claims set journal_entry_id = null where ...`, then delete lines/entry.

### Recipe 5 — Schedule a shift (as Omar) and clock in (as Priya)

```sql
-- Omar schedules
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

insert into public.workforce_shifts
  (entity_id, project_id, staff_id, shift_date, start_time, end_time, status, field_notes)
values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
   '33333333-3333-4333-8333-333333333333', '2026-12-27',
   '2026-12-27T14:00:00+04:00', '2026-12-27T22:00:00+04:00', 'scheduled', 'Bring the sample kit.');
commit;

-- Priya clocks in on her own shift
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

update public.workforce_shifts
set status = 'checked_in', clock_in_at = now(), clock_in_lat = 24.4672, clock_in_lng = 54.6031
where staff_id = '33333333-3333-4333-8333-333333333333' and shift_date = '2026-12-27'
returning id, status, clock_in_at;
commit;
```

### Recipe 6 — Change someone's role (as Aisha)

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

update public.entity_members
set role = 'project_manager'
where entity_id = 'a0000000-0000-4000-8000-000000000001'
  and user_id = '44444444-4444-4444-8444-444444444444'
returning id, role;
commit;
```

### Recipe 7 — Upload a receipt through the Dashboard (GUI)

Storage → **receipts** → **Upload file** → path must look like `<entity_uuid>/<user_uuid>/<filename>` (e.g. `a0000000-0000-4000-8000-000000000001/33333333-3333-4333-8333-333333333333/receipt-careem.jpg`). Then point a claim at it: `update public.expense_claims set receipt_path = 'a000…0001/3333…3333/receipt-careem.jpg' where id = 'b0000000-0000-4000-8000-000000000001';` and open that claim as Aisha in the app.

> Storage **INSERT policies do not apply to uploads made from the Dashboard** (Dashboard runs as the service role). Upload policies matter only for requests coming from the app with a user's JWT. Test receipt upload by submitting a claim with a file in the app as Priya.

---

## 7. See RLS with your own eyes (role playground)

Run these blocks exactly as written — `begin; … rollback;` means nothing is changed permanently. Each block acts as one user via the JWT trick.

### As Priya (Field Staff in Pulse only)

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select count(*) as journal_entries_she_sees from public.journal_entries;      -- 0  (no SELECT policy for field_staff)
select count(*) as audit_rows_she_sees       from public.audit_logs;          -- 0
select count(*) as accounts_she_sees         from public.chart_of_accounts;   -- 13 (Pulse only — plus Atlas Events if you did Recipe 1)
select title, status from public.expense_claims order by created_at;         -- only claims she submitted (4 in seed + Recipe 4's if kept)
select count(*) as shifts_she_sees           from public.workforce_shifts;    -- 3 (only her own shifts)
select count(*) as consulting_rows_she_sees  from public.expense_claims
 where entity_id = 'a0000000-0000-4000-8000-000000000002';                    -- 0  (not a member of Consulting)
rollback;
```

Now try to cheat — Priya trying to read the ledger, or to self-approve a claim. Each must fail:

```sql
-- Reading the ledger directly: RLS silently filters → 0 rows
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select count(*) from public.journal_entries;   -- 0
rollback;
```

```sql
-- Inserting a claim with status = 'approved': ERROR: new row violates row-level security policy for table "expense_claims"
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
insert into public.expense_claims
  (entity_id, submitted_by, expense_account_id, title, gross_amount, vat_amount, status)
values
  ('a0000000-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333',
   (select id from public.chart_of_accounts where entity_id = 'a0000000-0000-4000-8000-000000000001' and code = '5020'),
   'Sneaky self-approved claim', 100, 0, 'approved');
rollback;
```

Priya trying to approve or edit a claim (UPDATE has no policy for field staff → 0 rows, no error):

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
update public.expense_claims set status = 'approved' where title = 'Taxi to Dubai Mall activation';  -- UPDATE 0
rollback;
```

### As Omar (Project Manager in Pulse, Finance Admin in Consulting)

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select count(*) as journals_he_sees from public.journal_entries;             -- 20 + any you added (Pulse as PM + Consulting as Finance Admin)
select count(*) as pulse_audit_rows from public.audit_logs
 where entity_id = 'a0000000-0000-4000-8000-000000000001';                  -- 0  (audit is owner/finance_admin only → not in Pulse)
select count(*) as consulting_audit_rows from public.audit_logs
 where entity_id = 'a0000000-0000-4000-8000-000000000002';                 -- > 0 (he IS finance_admin in Consulting)

update public.journal_entries set description = 'tampered'
 where entity_id = 'a0000000-0000-4000-8000-000000000001';                   -- UPDATE 0 (PM cannot edit journals)
rollback;
```

### As Aisha (Owner in both)

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select count(*) as journals_she_sees   from public.journal_entries;   -- all of them
select count(*) as audit_rows_she_sees from public.audit_logs;        -- all of them
select count(*) as coa_rows_she_sees   from public.chart_of_accounts; -- 24 (13 + 11)
rollback;
```

> What you just verified: **the same SQL returns different rows depending on who asks.** That's RLS. And because the web app signs in as these users and uses the anon key, what you tested here is exactly what the browser (or a malicious user with the anon key) gets.

---

## 8. How the web app uses each piece

| Web app code (`apps/web/src/…`) | Supabase feature it calls |
| --- | --- |
| `lib/supabase/client.ts`, `lib/api/index.ts` | Creates the Supabase client from `NEXT_PUBLIC_SUPABASE_URL` + publishable/anon key. If the env vars are missing the app reports a configuration error instead of falling back to another backend. |
| `lib/api/supabase.ts → getAuthContext`, `signIn`, `signUp`, `signOut` | Supabase Auth. `signUp` passes `full_name` in user metadata, which `handle_new_user()` copies into `profiles`. |
| `createEntity` | `supabase.rpc('create_entity_with_default_coa', …)` |
| `postJournal` | `supabase.rpc('post_journal_entry', …)` |
| `listAccounts`, `createAccount`, `listJournals`, `listClaims`, `listProjects`, `listShifts`, `listAuditLogs`, `listMembers`, `updateMemberRole`, … | Plain PostgREST queries (`supabase.from('table').select/insert/update`), filtered by RLS automatically. |
| `submitClaim` | Uploads the receipt file to `storage.from('receipts').upload('<entity>/<user>/<file>')`, then inserts into `expense_claims`. |
| `approveClaim` | `update expense_claims set status='approved' …` → **trigger** creates the journal and sets `journal_entry_id`. |
| `getReceiptUrl` | `storage.from('receipts').createSignedUrl(path, 600)` — works only if the storage SELECT policy lets you see the object. |
| `getTrialBalance`, `getProfitAndLoss`, `getVatSummary` | `select * from view_trial_balance / view_profit_and_loss / view_vat_summary` |
| `hooks/use-realtime.ts` | Subscribes to `postgres_changes` on `expense_claims`, `workforce_shifts`, `journal_entries` and invalidates React Query caches. |

The app has a single backend implementation: `lib/api/supabase.ts`, exposed through the `Backend` interface in `lib/api/types.ts`. Every page reads and writes Supabase only.

---

## 9. Everyday Supabase Dashboard tour

| Where | What you'll use it for |
| --- | --- |
| **Table Editor** | Browse/edit rows like a spreadsheet (runs as `postgres`, bypasses RLS). Open `view_trial_balance` here to see the report as a grid. |
| **SQL Editor** | Everything in this guide. Saved snippets are handy for the verification queries. |
| **Database → Policies** | Visual list of every RLS policy with a "test" helper. Great to confirm a policy you just added. |
| **Database → Functions** | Your RPCs and trigger functions. |
| **Database → Triggers** | See `trg_auto_post_expense_claim`, `trg_audit_*`, and the `auth.users` trigger. |
| **Database → Views** | The 4 reporting views. |
| **Database → Publications** | `supabase_realtime` and which tables are in it. |
| **Authentication → Users** | See the 4 seeded users; **Add user** (toggle *Auto Confirm User*) for new ones; reset passwords. |
| **Storage** | The `receipts` bucket and uploaded files. |
| **Logs** (bottom of sidebar) → API / Postgres / Auth | When something returns an error in the app, the real message is usually here or in the browser console. |
| **Project Settings → API / API Keys** | URL + anon key for `.env.local`. |

If you change functions/tables and the REST API seems to "not see" the change, ask PostgREST to reload its cache:

```sql
notify pgrst, 'reload schema';
```

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `relation "public.xxx" does not exist` | Migration step not run, run out of order, or wrong project selected. | Re-run the 5 files in order in the right project. Select project via the breadcrumb / project switcher. |
| `permission denied for table …` when testing as `authenticated` | Missing `GRANT`s (e.g. `0005` not run). | Re-run `20260101000005_storage_realtime.sql`. |
| `new row violates row-level security policy for table "…"` | The user's role isn't allowed by any policy, or a `WITH CHECK` failed. | Check the policy list in section 3 step 2; confirm the user is a member with the right role in `entity_members`. |
| `Authentication required.` from `create_entity_with_default_coa` | You called it in the SQL Editor as `postgres` — `auth.uid()` is `NULL`. | Use the "pretend to be a user" block from section 6. In the app, it works automatically because the user is signed in. |
| `Access denied: Only Finance Admins or Owners can post journal entries.` | The impersonated `sub` isn't an owner/finance admin **of that entity**. | Use Aisha's UUID (or Omar's for the Consulting entity). |
| `Unbalanced Journal Entry: Total Debits (x) != Total Credits (y)` | Exactly what it says — this is the database protecting the ledger. | Make debits equal credits (in base currency after `exchange_rate`). |
| `function public.post_journal_entry(…) does not exist` from the app | PostgREST schema cache is stale after SQL edits, or the app sends wrong parameter names. | Run `notify pgrst, 'reload schema';`, refresh. Compare with `supabase.ts → postJournal`. |
| Seed fails with `duplicate key value violates unique constraint` on `auth.users` / `auth.identities` | Demo users already exist from a previous run. | Run the wipe block in section 11, then re-run `seed.sql`. |
| Login says `Invalid login credentials` for `aisha@nexledger.demo` | Seed not run on this project, or user's password changed. | Check Authentication → Users; reset the password there, or re-seed. |
| Login shows **Supabase not configured** | Env file in the wrong place, a typo in a variable name, or the dev server wasn't restarted. | `apps/web/.env.local`, exact names, restart `npm run dev`. |
| Sign-up says "check your inbox" | Email confirmation is ON for hosted projects. | Click the link, or Authentication → Providers → Email → turn off "Confirm email" for development. |
| Receipt upload fails with RLS error | File path isn't `{entity_id}/{user_id}/{filename}`, or user isn't a member. | The app builds the path automatically — check the user is a member of the active entity. |
| Live updates don't arrive in the browser | Publication missing tables, or websocket blocked. | Re-run `0005`, verify with the publication query in step 5, hard-refresh. |
| A change in the app doesn't show up in SQL Editor | Nothing wrong — `postgres` bypasses RLS and sees everything; the app may be caching. Refresh the page. | — |

---

## 11. Reset / clean up

### A) Wipe the dummy data but keep the schema (re-run the seed afterwards)

```sql
delete from public.audit_logs;
delete from public.expense_claims;
delete from public.journal_lines;
delete from public.journal_entries;
delete from public.workforce_shifts;
delete from public.projects;
delete from public.chart_of_accounts;
delete from public.entity_members;
delete from public.entities;
delete from auth.identities where user_id in (select id from auth.users where email like '%@nexledger.demo');
delete from auth.users where email like '%@nexledger.demo';
-- public.profiles rows disappear automatically (ON DELETE CASCADE from auth.users)
```

Then paste and run `seed.sql` again. (Deletion order respects foreign keys: claims before journals, lines before entries.)

### B) Drop everything and start the whole guide over

```sql
drop view if exists public.view_balance_sheet, public.view_trial_balance,
                      public.view_profit_and_loss, public.view_vat_summary;

drop table if exists public.audit_logs, public.expense_claims, public.workforce_shifts,
                     public.projects, public.journal_lines, public.journal_entries,
                     public.chart_of_accounts, public.entity_members, public.entities,
                     public.profiles cascade;

drop function if exists public.post_journal_entry(uuid, date, text, char, numeric, jsonb, text, uuid);
drop function if exists public.create_entity_with_default_coa(text, char, text, text, char, numeric);
drop function if exists public.auto_post_approved_expense() cascade;
drop function if exists public.log_audit_event() cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.is_entity_member(uuid);
drop function if exists public.has_entity_role(uuid, public.entity_role[]);

drop type if exists public.entity_role, public.account_type, public.journal_status,
                      public.claim_status, public.shift_status;
```

Then start again from Step 1. (The `receipts` bucket and storage policies can stay; delete them from Storage / Database → Policies if you want a truly blank project.)

### C) Prefer the CLI later?

```bash
npm install -g supabase          # or: brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref> --workdir packages/database
supabase db push --workdir packages/database       # applies new migrations
```

On a machine with Docker you can also run the whole stack locally: `npm run db:start`, then `npm run db:reset` (replays migrations + `seed.sql` from scratch).

---

## 12. What to learn next (exercises)

1. **Read a policy in English.** Open `Database → Policies → expense_claims` and explain each of the three policies in your own words. Then predict what Omar sees vs Priya, and confirm with section 7.
2. **Tighten the shift policy.** Right now staff can update *any* column of their own shift. Rewrite the `FOR UPDATE` policy so staff can only change `status`, `clock_in_*`, `clock_out_*`. Hint: `WITH CHECK` can compare `NEW` values to fixed values, or move the logic into a `BEFORE UPDATE` trigger that raises an exception if `auth.uid()` is a field staffer and other columns changed.
3. **Prevent staff from editing an already-reviewed claim.** Add `AND status IN ('submitted')`-style logic via a trigger on `expense_claims` that blocks UPDATE when the old row's status is `approved`/`paid`/`rejected`, unless the caller is an owner/finance admin (`has_entity_role(...)`).
4. **Add a `BEFORE DELETE` guard on `journal_entries`** that raises an exception if `OLD.status = 'posted'` — accounting systems never hard-delete posted entries.
5. **Write your own RPC**: `mark_claim_paid(p_claim_id uuid)` that checks owner/finance admin, required `status = 'approved'`, updates to `'paid'`, and returns the updated row.
6. **Add a column with your own migration file** `packages/database/supabase/migrations/20260101000006_expense_claims_notes.sql`: `alter table public.expense_claims add column if not exists notes text;` Then run it in the SQL Editor and `notify pgrst, 'reload schema';`.
7. **Multi-currency practice:** post a journal in USD for the AED entity with `p_exchange_rate = 3.6725` and confirm the trial balance uses base amounts (`debit_base`, `credit_base`) while `debit_amount` stays in USD.
8. **Watch Realtime:** with the app open in two browser windows as different users, approve a claim in one and watch the other window refresh its data without a page reload.

---

## 13. Glossary

- **Postgres / PostgreSQL** — the relational database Supabase is built on.
- **Supabase** — a hosted platform around Postgres: auto REST API (PostgREST), Auth, Storage, Realtime, and a Dashboard.
- **anon key** — public API key for the browser; permission is decided by the signed-in user's JWT + RLS.
- **service_role key** — admin key that bypasses RLS; server-side only, never in this web app.
- **JWT** — the token Supabase Auth issues on login; `auth.uid()` reads the user's UUID from it.
- **RLS** — Row-Level Security: per-row access checks enforced by Postgres.
- **Policy** — one RLS rule (`USING` = which existing rows you can see/target; `WITH CHECK` = what new/changed rows are allowed).
- **SECURITY DEFINER** — a function that runs with its owner's privileges (used for helper functions and triggers so they can read across tables / write audit logs safely).
- **Trigger** — function that runs automatically on INSERT/UPDATE/DELETE of a table.
- **RPC** — function callable from the client via `supabase.rpc()`.
- **Generated column** — a column computed by the database (`net_amount = gross_amount - vat_amount`); you never insert into it.
- **View** — a saved SELECT you can query like a table.
- **`security_invoker` view** — a view that runs with the caller's permissions so underlying RLS still applies.
- **Seed** — sample/dummy data inserted into a database for development.
- **Migration** — a versioned SQL file that changes the database schema.
- **Double-entry accounting** — every transaction is recorded as equal debits and credits; the ledger never goes out of balance.
- **Trial balance / P&L / Balance sheet / VAT summary** — the four reports, defined as views in `0004_views.sql`.
- **Signed URL** — a temporary, unguessable link to a private Storage file, valid for a few minutes.
