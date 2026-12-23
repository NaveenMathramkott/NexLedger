# @nexledger/database

Supabase backend for NexLedger: PostgreSQL schema, row-level security, RPC functions, triggers, reporting views, storage policies, realtime publication and seed data.

## Layout

```
packages/database/
└── supabase/
    ├── config.toml
    ├── seed.sql
    └── migrations/
        ├── schema.sql          enums, tables, indexes, profile/updated_at/audit triggers
        ├── rls.sql             helper functions + row-level security policies
        ├── rpc_triggers.sql    post_journal_entry, create_entity_with_default_coa, auto_post_approved_expense, member/audit triggers
        ├── views.sql           view_trial_balance, view_profit_and_loss, view_vat_summary, view_balance_sheet
        └── storage_realtime.sql receipts bucket + policies, realtime publication, grants
```

## Apply

Using the Supabase CLI (Docker required for the local stack):

```bash
# From the repo root
supabase start --workdir packages/database        # or: npm run db:start
supabase db reset --workdir packages/database     # replays migrations + seed.sql locally (npm run db:reset)

# Against a hosted project
supabase link --project-ref <project-ref> --workdir packages/database
supabase db push --workdir packages/database      # npm run db:push
```

Or run the migration files in order in the Supabase SQL editor, followed by `seed.sql` for sample data (local/staging only).

## What the migrations create

- **Tables**: `profiles`, `entities`, `entity_members`, `accounts`, `journal_entries`, `journal_lines`, `expense_claims`, `projects`, `workforce_shifts`, `audit_logs`.
- **Enums**: `entity_role`, `account_type`, `journal_status`, `claim_status`, `shift_status`.
- **Default chart of accounts** (11 accounts, UAE 5% VAT ready): Bank `1010` (CASH), AR `1020` (AR), Input VAT `1050` (INPUT_VAT), Staff Payable `2010` (STAFF_PAYABLE), AP `2020` (AP), Output VAT `2050` (OUTPUT_VAT), Equity `3010` (EQUITY), Revenue `4010` (REVENUE), Wages `5010` (WAGES_EXPENSE), Travel `5020` (TRAVEL_EXPENSE), Supplies `5030` (SUPPLIES_EXPENSE).
- **RLS**: every table is scoped to entities the signed-in user belongs to (`auth.uid()` + `has_entity_role()` helpers); writes require the appropriate role (e.g. only owners/finance admins post journals; project managers can approve claims but only finance admins/owners mark them paid). Audit logs are append-only and readable only by owners/finance admins.
- **RPCs**:
  - `post_journal_entry(p_entity_id, ...)` — validates double-entry balance (debits = credits in base currency at the supplied exchange rate), inserts a posted journal + lines, writes the audit log, returns the entry.
  - `create_entity_with_default_coa(p_name, ...)` — creates an entity, makes the caller its owner and seeds the default chart of accounts.
- **Trigger `auto_post_approved_expense`**: when a claim transitions to `approved`, creates + posts a journal:
  - Dr Expense account (net) · Dr Input VAT Recoverable (VAT) · Cr Staff Reimbursements Payable (gross)
  - Journal number `EXP-YYYYMMDD-XXXXXX`, linked back via `expense_claims.journal_entry_id`.
- **Views** (all `security_invoker = true`, so RLS applies):
  - `view_trial_balance` — per account debit/credit/net from **posted** journal lines only.
  - `view_profit_and_loss` — monthly revenue and expense amounts in base currency.
  - `view_vat_summary` — monthly output VAT payable (2050), input VAT recoverable (1050) and net VAT due.
  - `view_balance_sheet` — asset, liability and equity balances from posted entries.
- **Storage**: private `receipts` bucket; objects are stored under `<entity_id>/<user_id>/<uuid>.<ext>`; policies let entity members read and allow uploads to their own folder; the web app generates short-lived signed URLs on demand.
- **Realtime**: `expense_claims`, `workforce_shifts` and `journal_entries` are added to the `supabase_realtime` publication (idempotently) so the web portal and mobile clients receive live updates.

## Seed data (`seed.sql`)

Demo accounts (all share the password `Demo@1234`):

| Email                   | Name          | Pulse Event Activations (AED) | NexLedger Consulting (USD) |
| ----------------------- | ------------- | ----------------------------- | -------------------------- |
| `aisha@nexledger.demo`  | Aisha Khan    | Owner                         | Owner                      |
| `omar@nexledger.demo`   | Omar Hassan   | Project Manager               | Finance Admin              |
| `priya@nexledger.demo`  | Priya Nair    | Field Staff                   | —                          |
| `daniel@nexledger.demo` | Daniel Okafor | Field Staff                   | —                          |

The seed also creates the two entities, their charts of accounts, projects, journal entries (invoices with output VAT, wages, expenses), expense claims in various states, workforce shifts and audit log entries.

> `seed.sql` writes directly to `auth.users` / `auth.identities` so local sign-in works immediately. Use it only for local development or staging; for production create users through Supabase Auth (the `on_auth_user_created` trigger creates their `profiles` row automatically) and create entities from the app.

## Connecting the web app

In `apps/web/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
# or, on older projects:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

Restart the dev server. The web app is Supabase-only — both variables are required, and the login screen shows a configuration warning if they are missing.

### Notes & caveats

- The SQL was written against `SUPABASE_SETUP.md` and statically reviewed; it has not been executed against a live Postgres instance from this workspace. If your Supabase CLI/Postgres version flags anything (e.g. policy or publication syntax), adjust accordingly.
- The `views.sql` trial balance view intentionally filters to `journal_entries.status = 'posted'`.
- Never expose the `service_role` key to the web app; it only uses the anon key with RLS.
