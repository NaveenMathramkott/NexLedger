# NexLedger

Multi-entity, multi-currency **ERP & Workforce Operations Platform** for UAE project businesses — Next.js web portal backed by Supabase (Postgres, Auth, RLS, RPCs, Storage, Realtime).

The web app replaces fragmented spreadsheets and chat approvals with real-time double-entry accounting: approved field expense claims post balanced journals automatically, and the Trial Balance, P&L, Balance Sheet and UAE 5% VAT summary recalculate instantly.

---

## What is in this repository

```
nexledger/
├── apps/
│   ├── web/                    Next.js 16 (App Router) + React 19 + Tailwind CSS v4 web portal
│   ├── mobile/                 Expo SDK 58 / React Native app (React Navigation 7, no Expo Router)
│   └── storybook/              Next.js 16 documentation site — architecture, flows, design system & screenshot galleries (port 3001)
├── packages/
│   ├── shared/                 Shared TypeScript types, RBAC matrix, currency & accounting engine, zod schemas
│   └── database/               Supabase project: config, SQL migrations (schema, RLS, RPCs, views, storage) and seed
└── package.json                npm workspaces root
```

## Feature tour

| Area                             | What it does                                                                                                                                                                                                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Multi-entity, multi-currency** | Each entity has its own base currency, TRN, VAT rate, chart of accounts, ledger and team. Switch entities from the top bar; the same user can hold a different role in each entity.                                                                                                                                                         |
| **Dashboard**                    | Role-aware home: finance/manager KPIs (revenue, net profit & margin, cash, VAT position, pending approvals, receivables), revenue vs expenses area chart, expense donut, approval queue, recent journals and audit timeline. Field staff get a personal workspace with next shift, GPS clock-in, claim status and one-tap claim submission. |
| **Expense claims**               | Submit claims with receipt photo/PDF, project link and 5% VAT auto-calculation from the VAT-inclusive gross. Track `Submitted → Manager Approved → Paid` (or `Rejected`). CSV export.                                                                                                                                                       |
| **Approval Command Center**      | Managers / finance admins review pending claims with receipt preview, a live preview of the double-entry that will be posted, approve (auto-posts Dr Expense + Dr Input VAT / Cr Staff Reimbursements Payable), reject with a reason, or mark approved claims as paid.                                                                      |
| **General Ledger**               | Every posted journal entry with expandable line detail, currency and exchange rate, source badges (`Auto · Expense claim` vs manual), status filter and CSV export.                                                                                                                                                                         |
| **New Journal Entry**            | Double-entry builder with quick templates (client invoice with VAT, supplies purchase, wages, owner capital), multi-currency support, and a live balance check (debits must equal credits in base currency) before posting.                                                                                                                 |
| **Chart of Accounts**            | Accounts grouped by type (Assets, Liabilities, Equity, Revenue, Expenses) with live balances and totals; add new accounts.                                                                                                                                                                                                                  |
| **Financial Reports**            | Trial Balance, Profit & Loss (per-period filter, charts, margin), Balance Sheet (with current-period earnings; checks Assets = Liabilities + Equity) and UAE VAT Return Summary (output vs input VAT per month, chart and table). Export any report as CSV.                                                                                 |
| **Projects**                     | Campaign/retainer cards with budget utilisation from approved + paid claims, pending approvals, shift counts, assigned team avatars and GPS coordinates. Create new projects.                                                                                                                                                               |
| **Workforce & Shifts**           | Schedule shifts for team members on projects; check in / complete / cancel. Staff can clock in and out from their own workspace; GPS coordinates are captured in Supabase mode.                                                                                                                                                             |
| **Audit Trail**                  | Append-only audit log of every mutation with actor, action, record and old/new JSON snapshots (Owners & Finance Admins only).                                                                                                                                                                                                               |
| **Settings**                     | Entity profile, your entities, team members with per-entity role management, role permission matrix and environment info.                                                                                                                                                                                                                   |

### Roles & permissions

The UI (`can(role, permission)` in `@nexledger/shared`) and Postgres RLS policies enforce the same matrix:

| Capability               | Owner | Finance Admin | Project Manager | Field Staff |
| ------------------------ | :---: | :-----------: | :-------------: | :---------: |
| View general ledger      |  ✅   |      ✅       |       ✅        |      —      |
| Post journal entries     |  ✅   |      ✅       |        —        |      —      |
| View financial reports   |  ✅   |      ✅       |       ✅        |      —      |
| Submit expense claims    |  ✅   |      ✅       |       ✅        |     ✅      |
| Approve / reject claims  |  ✅   |      ✅       |       ✅        |      —      |
| Mark claims paid         |  ✅   |      ✅       |        —        |      —      |
| Manage projects          |  ✅   |      ✅       |       ✅        |      —      |
| Manage workforce shifts  |  ✅   |      ✅       |       ✅        |      —      |
| Manage chart of accounts |  ✅   |      ✅       |        —        |      —      |
| Manage members & roles   |  ✅   |      ✅       |        —        |      —      |
| Manage entity settings   |  ✅   |      ✅       |        —        |      —      |
| View audit trail         |  ✅   |      ✅       |        —        |      —      |

## Run it

NexLedger is **Supabase-only** — there is no browser demo backend and no local dummy data. Auth, rows, reports, receipts and realtime all come from your Supabase project.

> New to Supabase? Follow [`SUPABASE_LEARN.md`](SUPABASE_LEARN.md) — it explains every SQL file, how to run them in the Dashboard SQL Editor one by one, how to verify each step, how to load the dummy data and how to test RLS.

1. Create a Supabase project (or use the Supabase CLI locally — `supabase start` via Docker).
2. Apply the database migrations and dummy data (seed):
   - **Dashboard (no CLI needed):** SQL Editor → run the 5 files in `packages/database/supabase/migrations/` in filename order → run `packages/database/supabase/seed.sql`.
   - **CLI:** see [`packages/database/README.md`](packages/database/README.md).
     ```bash
     supabase link --project-ref <your-project-ref> --workdir packages/database
     npm run db:push        # supabase db push --workdir packages/database
     ```
     For local Supabase, `npm run db:reset` applies migrations + `seed.sql`.
3. Install dependencies and create `apps/web/.env.local` (copy `apps/web/.env.example`):
   ```bash
   npm install
   ```
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
   # Older projects still use the anon key instead:
   # NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Start the app:
   ```bash
   npm run dev          # http://localhost:3000
   ```
5. Sign in (or create an account) — the app uses the Supabase backend (`apps/web/src/lib/api/supabase.ts`) for Auth, RLS-protected tables, the `post_journal_entry` / `create_entity_with_default_coa` RPCs, the auto-post trigger, the private `receipts` bucket with signed URLs, and Realtime invalidation for `expense_claims`, `workforce_shifts` and `journal_entries`.

If the env vars are missing the login screen shows a **Supabase not configured** banner and the app cannot reach a backend.

Seeded Supabase accounts (from `packages/database/supabase/seed.sql`):

| Email                   | Password    | Role                                                           |
| ----------------------- | ----------- | -------------------------------------------------------------- |
| `aisha@nexledger.demo`  | `Demo@1234` | Owner in both entities                                         |
| `omar@nexledger.demo`   | `Demo@1234` | Project Manager (Pulse) / Finance Admin (NexLedger Consulting) |
| `priya@nexledger.demo`  | `Demo@1234` | Field Staff (Pulse)                                            |
| `daniel@nexledger.demo` | `Demo@1234` | Field Staff (Pulse)                                            |

> The seed inserts directly into `auth.users` for local/staging convenience. Do not run `seed.sql` against a production project — create users through Supabase Auth instead. New users with no entity get an onboarding screen where they can create their first entity and its default chart of accounts.

## Architecture notes

- **Monorepo**: npm workspaces. `@nexledger/shared` is TypeScript source transpiled by Next (`transpilePackages`), so there is no separate build step for it.
- **Data access**: all screens are client components and talk to a single `Backend` interface (`apps/web/src/lib/api/types.ts`) through React Query hooks (`apps/web/src/lib/queries.ts`). The backend is Supabase (`apps/web/src/lib/api/supabase.ts`), wired once in `apps/web/src/lib/api/index.ts`.
- **Auth/session state**: `AppProvider` (`apps/web/src/lib/app-context.tsx`) loads the auth context + memberships and remembers the active entity per user in `localStorage` (`nexledger.activeEntity.<userId>`).
- **Accounting engine**: pure functions in `packages/shared/src/accounting.ts` — COA defaults, journal validation, claim→journal line builder, and report computations (the UI-side mirror of the SQL views and trigger used for optimistic previews).
- **UI**: Tailwind CSS v4 (CSS-first theme tokens in `apps/web/src/app/globals.css`), Radix-based primitives, TanStack Table for data grids, Recharts for charts, Sonner for toasts, React Hook Form + zod for forms. System font stack — no external font fetch at build time.
- **Next.js 16**: App Router; all app routes live under `src/app/(app)/` behind an auth gate in `src/app/(app)/layout.tsx`.

## Scripts (run from the repo root)

| Command                                     | Description                                            |
| ------------------------------------------- | ------------------------------------------------------ |
| `npm run dev`                               | Start the Next.js dev server on port 3000              |
| `npm run build`                             | Production build of the web app                        |
| `npm run start`                             | Start the production server                            |
| `npm run typecheck`                         | TypeScript check for the web app                       |
| `npm run db:start` / `db:reset` / `db:push` | Supabase CLI shortcuts (`--workdir packages/database`) |
| `npm run dev -w @nexledger/storybook`       | Start the documentation site on port 3001              |
| `npm run build -w @nexledger/storybook`     | Production build of the docs site                      |
| `npm run typecheck -w @nexledger/storybook` | TypeScript check for the docs site                     |

## Environment variables

| Variable                               | Where                 | Purpose                                                                |
| -------------------------------------- | --------------------- | ---------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `apps/web/.env.local` | Supabase project URL (required)                                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/web/.env.local` | Supabase publishable key (required on newer projects)                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`        | `apps/web/.env.local` | Supabase anon key — supported as an alternative to the publishable key |

## Mobile app

`apps/mobile/` is the Expo SDK 58 / React Native field and manager app built with React Navigation 7 (native stack + role-aware bottom tabs). It shares the same Supabase backend and `@nexledger/shared` domain package as the web portal: receipt capture via `expo-image-picker`, GPS clock-in/out via `expo-location`, approvals, ledger, accounts, reports, projects, audit and settings. See [`apps/mobile/README.md`](apps/mobile/README.md) for setup, scripts and navigation details.

## Documentation site

`apps/storybook/` is a Next.js 16 documentation app covering the whole project — design system, Supabase integration, database schema, RLS/RBAC, RPCs, accounting, web and mobile architecture, interaction flows and 31 screenshots in lightbox galleries. Run it on port 3001:

```bash
npm run dev -w @nexledger/storybook     # http://localhost:3001
```

See [`apps/storybook/README.md`](apps/storybook/README.md) for structure and content conventions.

## Known limitations

- Seeded claims reference receipt _paths_ but the seed does not upload binary files; those previews show "Receipt unavailable" until you upload a receipt with a new claim.
- Entity profile fields (name, TRN, currency) are read-only after creation from the UI; a new entity can be created from Settings.
- The SQL in `packages/database` should be verified against your Supabase project version before production use; it was authored against the specification in `SUPABASE_SETUP.md` and statically reviewed, not executed in this workspace (no local Supabase/Docker available).
