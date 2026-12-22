# NexLedger

Multi-entity, multi-currency **ERP & Workforce Operations Platform** for UAE project businesses — Next.js web portal backed by Supabase (Postgres, Auth, RLS, RPCs, Storage, Realtime).

The web app replaces fragmented spreadsheets and chat approvals with real-time double-entry accounting: approved field expense claims post balanced journals automatically, and the Trial Balance, P&L, Balance Sheet and UAE 5% VAT summary recalculate instantly.

---

## What is in this repository

```
nexledger/
├── apps/
│   ├── web/                    Next.js 16 (App Router) + React 19 + Tailwind CSS v4 web portal
│   └── mobile/                 React Native / Expo app — Phase 4 placeholder (not implemented yet)
├── packages/
│   ├── shared/                 Shared TypeScript types, RBAC matrix, currency & accounting engine, zod schemas
│   └── database/               Supabase project: config, SQL migrations (schema, RLS, RPCs, views, storage) and seed
├── PROJECT_SETUP.md            Product & technical blueprint
├── SUPABASE_SETUP.md           Backend SQL specification
└── package.json                npm workspaces root
```

## Feature tour

| Area | What it does |
| --- | --- |
| **Multi-entity, multi-currency** | Each entity has its own base currency, TRN, VAT rate, chart of accounts, ledger and team. Switch entities from the top bar; the same user can hold a different role in each entity. |
| **Dashboard** | Role-aware home: finance/manager KPIs (revenue, net profit & margin, cash, VAT position, pending approvals, receivables), revenue vs expenses area chart, expense donut, approval queue, recent journals and audit timeline. Field staff get a personal workspace with next shift, GPS clock-in, claim status and one-tap claim submission. |
| **Expense claims** | Submit claims with receipt photo/PDF, project link and 5% VAT auto-calculation from the VAT-inclusive gross. Track `Submitted → Manager Approved → Paid` (or `Rejected`). CSV export. |
| **Approval Command Center** | Managers / finance admins review pending claims with receipt preview, a live preview of the double-entry that will be posted, approve (auto-posts Dr Expense + Dr Input VAT / Cr Staff Reimbursements Payable), reject with a reason, or mark approved claims as paid. |
| **General Ledger** | Every posted journal entry with expandable line detail, currency and exchange rate, source badges (`Auto · Expense claim` vs manual), status filter and CSV export. |
| **New Journal Entry** | Double-entry builder with quick templates (client invoice with VAT, supplies purchase, wages, owner capital), multi-currency support, and a live balance check (debits must equal credits in base currency) before posting. |
| **Chart of Accounts** | Accounts grouped by type (Assets, Liabilities, Equity, Revenue, Expenses) with live balances and totals; add new accounts. |
| **Financial Reports** | Trial Balance, Profit & Loss (per-period filter, charts, margin), Balance Sheet (with current-period earnings; checks Assets = Liabilities + Equity) and UAE VAT Return Summary (output vs input VAT per month, chart and table). Export any report as CSV. |
| **Projects** | Campaign/retainer cards with budget utilisation from approved + paid claims, pending approvals, shift counts, assigned team avatars and GPS coordinates. Create new projects. |
| **Workforce & Shifts** | Schedule shifts for team members on projects; check in / complete / cancel. Staff can clock in and out from their own workspace; GPS coordinates are captured in Supabase mode. |
| **Audit Trail** | Append-only audit log of every mutation with actor, action, record and old/new JSON snapshots (Owners & Finance Admins only). |
| **Settings** | Entity profile, your entities, team members with per-entity role management, role permission matrix, environment info and demo reset. |

### Roles & permissions

The UI (`can(role, permission)` in `@nexledger/shared`) and Postgres RLS policies enforce the same matrix:

| Capability | Owner | Finance Admin | Project Manager | Field Staff |
| --- | :-: | :-: | :-: | :-: |
| View general ledger | ✅ | ✅ | ✅ | — |
| Post journal entries | ✅ | ✅ | — | — |
| View financial reports | ✅ | ✅ | ✅ | — |
| Submit expense claims | ✅ | ✅ | ✅ | ✅ |
| Approve / reject claims | ✅ | ✅ | ✅ | — |
| Mark claims paid | ✅ | ✅ | — | — |
| Manage projects | ✅ | ✅ | ✅ | — |
| Manage workforce shifts | ✅ | ✅ | ✅ | — |
| Manage chart of accounts | ✅ | ✅ | — | — |
| Manage members & roles | ✅ | ✅ | — | — |
| Manage entity settings | ✅ | ✅ | — | — |
| View audit trail | ✅ | ✅ | — | — |

## Two ways to run

### 1. Demo Sandbox mode (default — zero configuration)

With no Supabase environment variables the web app runs entirely in the browser. The demo backend (`apps/web/src/lib/api/demo.ts`) mirrors the real backend: it seeds two entities, chart of accounts, posted journals, claims, shifts and projects, persists to `localStorage` (`nexledger.demo.v3`), enforces the same RBAC checks, auto-posts claim journals on approval and computes the reporting views.

```bash
npm install
npm run dev          # http://localhost:3000
```

On the login screen pick a persona (or switch at any time from the **Demo Sandbox** pill in the top bar):

| Persona | Email | Role | Entity |
| --- | --- | --- | --- |
| **Aisha Khan** | `aisha@nexledger.demo` | Owner / Finance Admin | Pulse Event Activations (AED) and NexLedger Consulting (USD) |
| **Omar Hassan** | `omar@nexledger.demo` | Project Manager (Pulse) / Finance Admin (Consulting) | Pulse Event Activations / NexLedger Consulting |
| **Priya Nair** | `priya@nexledger.demo` | Field Staff | Pulse Event Activations |

> Daniel Okafor (`daniel@nexledger.demo`, Field Staff) also exists in the demo data but is not listed as a quick-login persona.

Any password works for email sign-in in demo mode (`signIn` looks up the demo email only). A good 10-minute walkthrough:

1. Sign in as **Priya** → Dashboard → submit an expense claim with a receipt.
2. Switch to **Aisha** (or Omar) → Approvals → open the claim → inspect the receipt and ledger preview → **Approve & post**. Open the General Ledger / Reports to see the new entry and updated VAT position.
3. Post a manual journal from **New Journal Entry** using a template (e.g. client invoice with 5% VAT) and check the Trial Balance / P&L / Balance Sheet / VAT tabs.
4. Switch to **Omar** to see the Project Manager view (no audit trail, no manual journals, can approve claims and manage shifts).
5. Use **Settings → Reset demo sandbox** to restore the seeded state.

To force demo mode even when Supabase variables exist, set `NEXT_PUBLIC_FORCE_DEMO=true`.

### 2. Connected Supabase mode

1. Create a Supabase project (or use the Supabase CLI locally — `supabase start` via Docker).
2. Apply the database migrations and seed — see [`packages/database/README.md`](packages/database/README.md):
   ```bash
   supabase link --project-ref <your-project-ref> --workdir packages/database
   npm run db:push        # supabase db push --workdir packages/database
   ```
   For local Supabase, `npm run db:reset` applies migrations + `seed.sql`.
3. Create `apps/web/.env.local` (copy `apps/web/.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Restart `npm run dev`. The login screen now shows email/password sign-in and sign-up; the app automatically uses the Supabase backend (`apps/web/src/lib/api/supabase.ts`): Auth, RLS-protected tables, `post_journal_entry` / `create_entity_with_default_coa` RPCs, the auto-post trigger, private `receipts` storage bucket with signed URLs, and Realtime invalidation for `expense_claims`, `workforce_shifts` and `journal_entries`.

Seeded Supabase accounts (from `packages/database/supabase/seed.sql`):

| Email | Password | Role |
| --- | --- | --- |
| `aisha@nexledger.demo` | `Demo@1234` | Owner in both entities |
| `omar@nexledger.demo` | `Demo@1234` | Project Manager (Pulse) / Finance Admin (NexLedger Consulting) |
| `priya@nexledger.demo` | `Demo@1234` | Field Staff (Pulse) |
| `daniel@nexledger.demo` | `Demo@1234` | Field Staff (Pulse) |

> The seed inserts directly into `auth.users` for local/staging convenience. Do not run `seed.sql` against a production project — create users through Supabase Auth instead.

## Architecture notes

- **Monorepo**: npm workspaces. `@nexledger/shared` is TypeScript source transpiled by Next (`transpilePackages`), so there is no separate build step for it.
- **Data access**: all screens are client components and talk to a single `Backend` interface (`apps/web/src/lib/api/types.ts`) through React Query hooks (`apps/web/src/lib/queries.ts`). The active backend is chosen once in `apps/web/src/lib/api/index.ts` based on `isDemoMode`.
- **Auth/session state**: `AppProvider` (`apps/web/src/lib/app-context.tsx`) loads the auth context + memberships and remembers the active entity per user in `localStorage` (`nexledger.activeEntity.<userId>`).
- **Accounting engine**: pure functions in `packages/shared/src/accounting.ts` — COA defaults, journal validation, claim→journal line builder, and report computations (used as a fallback/demo mirror of the SQL views and trigger).
- **UI**: Tailwind CSS v4 (CSS-first theme tokens in `apps/web/src/app/globals.css`), Radix-based primitives, TanStack Table for data grids, Recharts for charts, Sonner for toasts, React Hook Form + zod for forms. System font stack — no external font fetch at build time.
- **Next.js 16**: App Router; all app routes live under `src/app/(app)/` behind an auth gate in `src/app/(app)/layout.tsx`.

## Scripts (run from the repo root)

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server on port 3000 |
| `npm run build` | Production build of the web app |
| `npm run start` | Start the production server |
| `npm run typecheck` | TypeScript check for the web app |
| `npm run db:start` / `db:reset` / `db:push` | Supabase CLI shortcuts (`--workdir packages/database`) |

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/web/.env.local` | Supabase project URL — presence (with the anon key) enables connected mode |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `apps/web/.env.local` | Supabase anon key |
| `NEXT_PUBLIC_FORCE_DEMO` | `apps/web/.env.local` | Set `true` to force Demo Sandbox mode even when Supabase variables are present |

## Mobile app

`apps/mobile/` is a placeholder for the Phase 4 React Native / Expo field-staff app. Its intended scope (receipt capture, GPS clock-in, push approvals) is described in the setup docs; it is not implemented in this repository yet. The shared package and Supabase schema (including Realtime on `expense_claims` and `workforce_shifts`) are ready for it.

## Known limitations

- The demo sandbox stores everything in `localStorage`; clearing site data or using another browser resets it. Seeded demo claims have no binary receipt file — receipts you upload in the browser preview inline.
- Entity profile fields (name, TRN, currency) are read-only after creation from the UI; a new entity can be created from Settings.
- In connected mode the SQL in `packages/database` should be verified against your Supabase project version before production use; it was authored against the specification in `SUPABASE_SETUP.md` and statically reviewed, not executed in this workspace (no local Supabase/Docker available).
