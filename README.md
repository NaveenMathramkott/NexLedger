<div align="center">

# NexLedger

<p align="center">
  <img src="apps/storybook/assets/webScreens/dashboardScreen.png" alt="NexLedger web dashboard with KPI cards, revenue vs expenses chart, approval queue and recent journals" width="72%" />
  &nbsp;
  <img src="apps/storybook/assets/mobileScreens/homeScreen.png" alt="NexLedger mobile dashboard home screen" width="15%" />
</p>

**Multi-entity, multi-currency ERP & Workforce Operations Platform for UAE project businesses**

Field receipts → manager approval → balanced journals → live financial statements, on web and mobile.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org) [![React](https://img.shields.io/badge/React-19.3-087EA4?style=flat-square&logo=react&logoColor=white)](https://react.dev) [![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev) [![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactnative.dev) [![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com) [![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org) [![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

[![Documentation](https://img.shields.io/badge/Docs-apps%2Fstorybook-0F766E?style=flat-square&logo=readthedocs&logoColor=white)](apps/storybook/README.md)

</div>

<!-- Hero preview — mirrors the documentation home page -->

---

## Table of contents

- [NexLedger](#nexledger)
  - [Table of contents](#table-of-contents)
  - [Overview](#overview)
  - [Features](#features)
  - [Architecture](#architecture)
  - [Repository structure](#repository-structure)
  - [Tech stack](#tech-stack)
  - [Quick start](#quick-start)
    - [1. Prerequisites](#1-prerequisites)
    - [2. Clone and install](#2-clone-and-install)
    - [3. Provision the database](#3-provision-the-database)
    - [4. Configure environment files](#4-configure-environment-files)
    - [5. Run the web portal](#5-run-the-web-portal)
    - [6. Run the mobile app](#6-run-the-mobile-app)
    - [7. Run the documentation site](#7-run-the-documentation-site)
  - [Demo accounts](#demo-accounts)
  - [Roles \& permissions](#roles--permissions)
  - [Applications](#applications)
    - [Web portal — `apps/web`](#web-portal--appsweb)
    - [Mobile app — `apps/mobile`](#mobile-app--appsmobile)
    - [Documentation site — `apps/storybook`](#documentation-site--appsstorybook)
    - [Shared package — `packages/shared`](#shared-package--packagesshared)
  - [Backend \& database](#backend--database)
    - [Tables](#tables)
    - [RPCs \& triggers](#rpcs--triggers)
    - [Reporting views](#reporting-views)
    - [Storage \& realtime](#storage--realtime)
  - [Core flows](#core-flows)
    - [Expense to ledger](#expense-to-ledger)
    - [Onboarding \& entity switching](#onboarding--entity-switching)
    - [Workforce \& GPS shifts](#workforce--gps-shifts)
    - [Reporting \& VAT](#reporting--vat)
  - [Scripts](#scripts)
    - [Root commands](#root-commands)
    - [By workspace](#by-workspace)
  - [Environment variables](#environment-variables)
  - [Further documentation](#further-documentation)
  - [Known limitations](#known-limitations)
  - [Production checklist](#production-checklist)

---

## Overview

NexLedger gives project-driven businesses in the UAE a single system for finance and field operations. Project teams
capture receipts, clock shifts with GPS and report sales from their phones; managers and finance approve, post and
report from the web portal or from their own phones — all against one Supabase/PostgreSQL backend with enforced
double-entry accounting.

- **Supabase-only backend** — Auth, PostgREST, RPCs, private Storage and Realtime. There is no browser demo backend
  and no local dummy data layer.
- **Real double-entry ledger** — every financial event becomes a balanced journal entry; reports are derived from
  posted lines, never edited directly.
- **Database-enforced security** — Row-Level Security on all tables and storage folders, guarded `SECURITY DEFINER`
  RPCs and triggers, plus an immutable audit log.
- **Two clients, one domain model** — the Next.js web portal and the Expo mobile app share types, RBAC, form schemas
  and accounting calculations from `@nexledger/shared`.

---

## Features

| Area                              | What it does                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Multi-entity & multi-currency** | Each entity owns its base currency, TRN, VAT rate, chart of accounts, ledger, projects and team. Switch entities from the top bar; one user can hold a different role in each entity.                                                                                                          |
| **Role-aware dashboard**          | Finance/manager view with revenue, net profit & margin, cash, VAT position, pending approvals and receivables KPIs, charts, approval queue, recent journals and audit timeline. Field staff get a personal workspace with next shift, GPS clock-in, claim status and one-tap claim submission. |
| **Expense claims**                | Submit claims with receipt photo/PDF, optional project link and 5% VAT auto-calculated from the VAT-inclusive gross. Track `Submitted → Approved → Paid`, or `Rejected` with a reason. CSV export on web.                                                                                      |
| **Approval Command Center**       | Review pending claims with receipt preview and a live preview of the double-entry that approval will post. Approve, reject with a reason, or mark approved claims paid.                                                                                                                        |
| **General Ledger**                | Every posted journal with expandable debit/credit lines, transaction and base currency amounts, exchange rate, source badges (manual vs `EXPENSE_CLAIM`) and CSV export.                                                                                                                       |
| **New journal entry**             | Double-entry builder with quick templates (client invoice with VAT, supplies, wages, owner capital), multi-currency lines and a live balance check before posting via `post_journal_entry`.                                                                                                    |
| **Chart of accounts**             | Accounts grouped by type with live balances from `view_trial_balance`; finance roles can add accounts.                                                                                                                                                                                         |
| **Financial reports**             | Trial Balance, Profit & Loss (period filter, charts, margin), Balance Sheet (current-period earnings, `Assets = Liabilities + Equity` check) and UAE 5% VAT Return Summary. Export any report as CSV on web.                                                                                   |
| **Projects**                      | Campaign/retainer cards with budget utilisation from approved + paid claims, pending approvals, shift counts, team avatars and optional GPS coordinates.                                                                                                                                       |
| **Workforce & shifts**            | Schedule shifts on projects for team members; clock in/out with captured GPS coordinates (mobile), complete with reported sales and notes, or cancel.                                                                                                                                          |
| **Audit trail**                   | Append-only log of journal and claim changes with actor, action, record and old/new JSON snapshots — visible to Owners and Finance Admins.                                                                                                                                                     |
| **Settings**                      | Entity profile, workspace switcher, team role management, the live RBAC permission matrix and environment information.                                                                                                                                                                         |
| **Mobile app**                    | Expo SDK 58 / React Native companion with React Navigation 7, camera receipt capture, GPS attendance, approvals, ledger, reports, projects and audit — sharing the same Supabase backend and realtime updates.                                                                                 |
| **Documentation site**            | `apps/storybook` — a Next.js 16 docs app covering architecture, database, security, accounting, both applications, interaction flows and 31 captured screens.                                                                                                                                  |

---

## Architecture

```mermaid
flowchart TB
    subgraph clients["Clients"]
        W["Web Portal<br/>Next.js 16 · React 19 · Tailwind v4"]
        M["Mobile App<br/>Expo SDK 58 · React Navigation 7"]
    end

    S["@nexledger/shared<br/>types · RBAC · zod schemas · currency · accounting"]

    subgraph supa["Supabase platform"]
        A["Auth"]
        P["PostgREST + RLS"]
        R["RPCs & Triggers"]
        ST["Storage · private receipts"]
        RT["Realtime"]
    end

    DB[("PostgreSQL<br/>10 tables · 4 reporting views · audit log")]

    W --> S
    M --> S
    W --> A
    W --> P
    W --> R
    W --> ST
    W --> RT
    M --> A
    M --> P
    M --> R
    M --> ST
    M --> RT

    A --> DB
    P --> DB
    R --> DB
    ST --> DB
    RT --> DB
```

- **Clients stay thin.** Screens call typed React Query hooks such as `useClaims()` or `useAccounts()` keyed by
  `[key, activeEntityId]`. A single `Backend` / `api` surface wraps table queries, RPC calls and storage operations.
- **Shared rules live once.** `@nexledger/shared` is TypeScript source consumed directly — Next.js transpiles it via
  `transpilePackages`, Metro resolves it for React Native. There is no separate build or publish step.
- **Postgres is the security and accounting boundary.** RLS policies evaluate membership and role using
  `auth.uid()`. Journal posting, entity onboarding and automatic claim posting run inside `SECURITY DEFINER`
  functions or triggers so every client gets identical guarantees.
- **Realtime keeps clients in sync.** Both apps subscribe to `postgres_changes` on `expense_claims`,
  `workforce_shifts` and `journal_entries`, invalidating React Query caches on change.
- **Reports are derived, not stored.** Trial Balance, P&L, VAT summary and Balance Sheet are SQL views over posted
  journal lines; the shared package mirrors the formulas for previews and checks.

---

## Repository structure

```text
nexledger/
├── apps/
│   ├── web/                     Next.js 16 portal (App Router, React 19, Tailwind v4)
│   │   ├── public/              favicon + app icons
│   │   └── src/
│   │       ├── app/             (app) routes, login, layout, globals.css
│   │       ├── components/      shell, dashboards, dialogs, charts, ui/*
│   │       ├── hooks/           use-realtime, use-claim-actions
│   │       ├── lib/             api/*, app-context, queries, supabase
│   │       └── store/           ui store
│   ├── mobile/                  Expo SDK 58 app (React Navigation 7, no Expo Router)
│   │   ├── App.tsx              providers, root stack, role-aware tabs
│   │   ├── assets/              icons, splash, adaptive icon
│   │   └── src/
│   │       ├── components/      ui, fields, charts, TopBar, sheets
│   │       ├── context/         AppContext, ToastContext
│   │       ├── lib/             supabase, api, queries, realtime, format
│   │       ├── navigation/      types.ts
│   │       ├── screens/         Login, Dashboard, Claims, Ledger, Reports, ...
│   │       └── theme.ts         design tokens mirrored from web
│   └── storybook/               Documentation site (Next.js 16, port 3001)
│       ├── assets/              source screenshots (12 web + 19 mobile)
│       ├── scripts/             sync-assets.mjs → public/assets
│       └── src/                 docs shell, content pages, components
├── packages/
│   ├── shared/                  @nexledger/shared — types, RBAC, zod, accounting
│   │   └── src/                 types, permissions, currency, accounting, schemas
│   └── database/                Supabase project config + SQL
│       └── supabase/
│           ├── migrations/      schema, rls, rpc_triggers, views, storage_realtime
│           ├── seed.sql         demo users, entities, projects, journals, claims
│           └── config.toml
├── project_setup.md             environment & project setup notes
├── supabase_setup.md            Supabase specification reference
├── supabase_learn.md            walkthrough of every SQL file and RLS test
├── package.json                 npm workspaces + root scripts
└── README.md
```

---

## Tech stack

| Layer        | Web portal                                             | Mobile app                                                                 | Backend                                 |
| ------------ | ------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------- |
| Framework    | Next.js 16.5 (App Router), React 19.3                  | Expo SDK 58 (~58.1.4), React Native 0.88.2, React 19.3                     | Supabase (hosted or CLI local stack)    |
| Language     | TypeScript 5.9 (strict)                                | TypeScript 6.0 (strict)                                                    | SQL / PL/pgSQL                          |
| Routing      | File-based App Router under `src/app`                  | React Navigation 7 (`native-stack`, `bottom-tabs`)                         | —                                       |
| Styling      | Tailwind CSS v4 tokens, Radix primitives, Lucide icons | StyleSheet tokens in `src/theme.ts`, Feather icons, `expo-linear-gradient` | —                                       |
| Server state | TanStack React Query 5                                 | TanStack React Query 5                                                     | —                                       |
| Forms        | React Hook Form + `zodResolver`                        | Controlled inputs + shared zod schemas                                     | —                                       |
| Data / SDK   | `@supabase/supabase-js` + `@supabase/ssr`              | `@supabase/supabase-js` + AsyncStorage                                     | Auth, PostgREST, RPC, Storage, Realtime |
| Charts       | Recharts                                               | `react-native-svg` custom charts                                           | SQL reporting views                     |
| Device APIs  | Browser APIs, CSV downloads                            | `expo-image-picker`, `expo-location`, `expo-haptics`                       | —                                       |

---

## Quick start

### 1. Prerequisites

- **Node.js 20+** and npm (the repository uses npm workspaces).
- A **Supabase project** (hosted) or the **Supabase CLI with Docker** for a local stack.
- For mobile: **Expo Go** (SDK 58), a development build, or an iOS/Android emulator / web browser.

### 2. Clone and install

```bash
git clone https://github.com/NaveenMathramkott/NexLedger.git
cd NexLedger
npm install
```

### 3. Provision the database

Create a Supabase project, then apply the five migrations in filename order and seed the demo data.

**Option A — Supabase Dashboard (no CLI):** open **SQL Editor** and run each file from
`packages/database/supabase/migrations/`, then `seed.sql`.

| Order | File                   | Creates                                                                                |
| :---: | ---------------------- | -------------------------------------------------------------------------------------- |
|   1   | `schema.sql`           | Enums, 10 tables, indexes, profile sync trigger and audit trigger function             |
|   2   | `rls.sql`              | `is_entity_member` / `has_entity_role` helpers and every RLS policy                    |
|   3   | `rpc_triggers.sql`     | `post_journal_entry`, `create_entity_with_default_coa`, `auto_post_approved_expense`   |
|   4   | `views.sql`            | `view_trial_balance`, `view_profit_and_loss`, `view_vat_summary`, `view_balance_sheet` |
|   5   | `storage_realtime.sql` | Private `receipts` bucket, storage policies, Realtime publication, grants              |
|   6   | `seed.sql`             | Demo users, entities, COA, projects, journals, shifts and claims                       |

**Option B — Supabase CLI:**

```bash
supabase link --project-ref <your-project-ref> --workdir packages/database
npm run db:push          # push migrations

# Or run a full local stack (Docker required)
npm run db:start
npm run db:reset         # applies migrations + seed.sql
```

> [!WARNING]
> `seed.sql` inserts users directly into `auth.users` with the known password `Demo@1234` for local and staging
> convenience. Never run it against a production project — create users through Supabase Auth instead.

### 4. Configure environment files

Copy the examples and fill in the project URL and publishable key from **Project Settings → API Keys**.

```bash
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
```

```env
# apps/web/.env.local
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
# Older projects can use the anon key instead:
# NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

```env
# apps/mobile/.env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
# EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

> [!NOTE]
> If the web env is missing, the login page shows a **Supabase not configured** banner and disables requests. Mobile
> shows the equivalent message on its login screen. Restart Expo after changing its env file.

### 5. Run the web portal

```bash
npm run dev              # http://localhost:3000
```

Unauthenticated visitors are routed to `/login`. If you are using a brand-new Supabase project without the seed, use
**Create account** and create your first entity on the onboarding screen.

### 6. Run the mobile app

```bash
npm run start -w @nexledger/mobile      # Expo dev server (QR code)
npm run android -w @nexledger/mobile    # Android
npm run ios -w @nexledger/mobile        # iOS (macOS)
npm run web -w @nexledger/mobile        # Web preview
```

### 7. Run the documentation site

```bash
npm run dev -w @nexledger/storybook     # http://localhost:3001
```

The docs app covers the whole project — design system, Supabase integration, schema, security, accounting, web and
mobile internals, interaction flows and full screenshot galleries.

---

## Demo accounts

Seeded by `packages/database/supabase/seed.sql`:

| Email                   | Password    | Membership                                                                       |
| ----------------------- | ----------- | -------------------------------------------------------------------------------- |
| `aisha@nexledger.demo`  | `Demo@1234` | Owner in both entities                                                           |
| `omar@nexledger.demo`   | `Demo@1234` | Project Manager (Pulse Event Activations) / Finance Admin (NexLedger Consulting) |
| `priya@nexledger.demo`  | `Demo@1234` | Field Staff (Pulse Event Activations)                                            |
| `daniel@nexledger.demo` | `Demo@1234` | Field Staff (Pulse Event Activations)                                            |

Two entities are seeded: **Pulse Event Activations** (AED base, 5% VAT) and **NexLedger Consulting** (USD base).
Sign up with a new email to experience zero-membership onboarding and entity creation.

---

## Roles & permissions

The same 12-permission matrix exists twice on purpose: as `can(role, permission)` in `@nexledger/shared` to shape the
UI, and as PostgreSQL RLS policies to enforce what data can actually be read or written.

| Capability                       | Owner | Finance Admin | Project Manager | Field Staff |
| -------------------------------- | :---: | :-----------: | :-------------: | :---------: |
| View general ledger              |  ✅   |      ✅       |       ✅        |      —      |
| Post journal entries             |  ✅   |      ✅       |        —        |      —      |
| View financial reports           |  ✅   |      ✅       |       ✅        |      —      |
| Submit expense claims            |  ✅   |      ✅       |       ✅        |     ✅      |
| Review / approve / reject claims |  ✅   |      ✅       |       ✅        |      —      |
| Mark claims paid                 |  ✅   |      ✅       |        —        |      —      |
| Manage projects                  |  ✅   |      ✅       |       ✅        |      —      |
| Manage workforce shifts          |  ✅   |      ✅       |       ✅        |      —      |
| Manage chart of accounts         |  ✅   |      ✅       |        —        |      —      |
| Manage members & roles           |  ✅   |      ✅       |        —        |      —      |
| Manage entity settings           |  ✅   |      ✅       |        —        |      —      |
| View audit trail                 |  ✅   |      ✅       |        —        |      —      |

Additional database rules:

- A claim can only be inserted by its submitter (`submitted_by = auth.uid()`) with status `draft` or `submitted`.
- Field staff can only see and update their own shifts; managers, finance admins and owners manage all shifts.
- Receipts are stored in the private `receipts` bucket under `{entity_id}/{user_id}/{filename}` and viewed through
  10-minute signed URLs.

---

## Applications

### Web portal — `apps/web`

Next.js 16 App Router application on **port 3000**.

| Route         | Page                                           | Access                                          |
| ------------- | ---------------------------------------------- | ----------------------------------------------- |
| `/login`      | Sign in / Create account                       | Signed-out visitors                             |
| `/dashboard`  | Role-aware dashboard (manager or field staff)  | All members                                     |
| `/claims`     | Expense claims list, submit dialog, CSV export | All members (staff see own)                     |
| `/approvals`  | Approval Command Center                        | `review_claims`                                 |
| `/ledger`     | General Ledger                                 | `view_ledger`                                   |
| `/ledger/new` | New Journal Entry builder                      | `manage_ledger`                                 |
| `/accounts`   | Chart of Accounts                              | All view; add requires `manage_accounts`        |
| `/reports`    | Trial Balance, P&L, Balance Sheet, VAT summary | `view_reports`                                  |
| `/projects`   | Projects & Campaigns                           | All view; create requires `manage_projects`     |
| `/workforce`  | Workforce & Shifts                             | Scoped by role; manage requires `manage_shifts` |
| `/audit`      | Audit Trail                                    | `view_audit`                                    |
| `/settings`   | Entity, team, permission matrix, environment   | All; team management requires `manage_members`  |

### Mobile app — `apps/mobile`

Expo SDK 58 / React Native app built with **React Navigation 7** (native stack + role-aware bottom tabs — no Expo
Router). It shares the Supabase backend and `@nexledger/shared` with the portal.

- **Manager tabs:** Home · Claims · Approvals · Ledger · More
- **Field staff tabs:** Home · Claims · Shifts · More
- **Highlights:** camera/library receipt upload, GPS clock-in/out, approvals inbox, multi-line journal builder,
  accounts, reports, projects, audit and team permissions.

See [`apps/mobile/README.md`](apps/mobile/README.md) for the full screen map and setup notes.

### Documentation site — `apps/storybook`

A Next.js 16 documentation application on **port 3001** styled with the NexLedger design system:

- 20 pages across Getting Started, Architecture, Applications, Interaction Flows and Reference
- `⌘K` / `Ctrl+K` search, sidebar navigation, scroll-spy “On this page” TOC and mobile drawer
- Architecture, ERD, data flow, onboarding, realtime and navigation diagrams
- 31 screenshots (12 web, 19 mobile) with a keyboard-friendly lightbox

See [`apps/storybook/README.md`](apps/storybook/README.md) for structure and content conventions.

### Shared package — `packages/shared`

`@nexledger/shared` is the single source of truth for domain logic:

| Module           | Contents                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`       | Interfaces mirroring the SQL schema: entities, accounts, journals, claims, shifts, projects, audit logs and report rows                                    |
| `permissions.ts` | `Permission` union, 12-permission matrix, `can(role, permission)`, role labels and descriptions                                                            |
| `currency.ts`    | `round2`, `round6`, supported currencies with indicative AED rates, `indicativeRate`, `formatMoney`, `formatRate`                                          |
| `accounting.ts`  | `DEFAULT_COA`, `validateJournalLines`, `buildClaimJournalLines`, `computeTrialBalance`, `computeProfitAndLoss`, `computeVatSummary`, `computeBalanceSheet` |
| `schemas.ts`     | Zod schemas and input types for login, sign-up, entity, account, claim, journal, project and shift forms                                                   |

---

## Backend & database

Everything lives in `packages/database/supabase/`.

### Tables

**Identity & tenancy:** `profiles`, `entities`, `entity_members`
**Accounting core:** `chart_of_accounts`, `journal_entries`, `journal_lines`, `audit_logs`
**Operations:** `projects`, `workforce_shifts`, `expense_claims`

Enums: `entity_role`, `account_type`, `journal_status`, `claim_status`, `shift_status`.

### RPCs & triggers

| Routine                               | Purpose                                                                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `post_journal_entry(...)`             | Atomically posts a journal header and its lines; rejects unbalanced or single-line entries and non-finance callers                             |
| `create_entity_with_default_coa(...)` | Creates an entity, adds the caller as owner and seeds the 11 default UAE accounts                                                              |
| `auto_post_approved_expense()`        | `BEFORE UPDATE` trigger on `expense_claims`; posts Dr Expense + Dr Input VAT / Cr Staff Reimbursements Payable when a claim becomes `approved` |
| `handle_new_user()`                   | `AFTER INSERT` trigger on `auth.users`; creates the matching `profiles` row                                                                    |
| `log_audit_event()`                   | Trigger function recording old/new JSON snapshots of journal and claim changes into `audit_logs`                                               |

### Reporting views

| View                   | Grain                                                                    |
| ---------------------- | ------------------------------------------------------------------------ |
| `view_trial_balance`   | Entity × account: total debit, credit and net balance for posted entries |
| `view_profit_and_loss` | Entity × month × account: revenue and expense totals                     |
| `view_vat_summary`     | Entity × month: output VAT, input VAT and net VAT due                    |
| `view_balance_sheet`   | Entity × account type: asset, liability and equity balances              |

All views use `WITH (security_invoker = true)` so Row-Level Security applies to report queries.

### Storage & realtime

- Private `receipts` bucket; policies validate the `{entity_id}/{user_id}/...` folder structure.
- Realtime publication includes `expense_claims`, `workforce_shifts` and `journal_entries`.
- Web subscribes on `nexledger-operational-sync`; mobile on `nexledger-mobile-operational-sync`.

---

## Core flows

### Expense to ledger

1. **Field staff submit a claim** on mobile (or web) with a receipt photo, account, project, VAT and FX rate. The file
   uploads to the private `receipts` bucket and the claim is inserted as `submitted`.
2. **Managers are notified in real time** — the approvals queue refreshes via Realtime invalidation.
3. **Review** shows the receipt via a signed URL and a live journal preview from `buildClaimJournalLines`.
4. **Approve** triggers `auto_post_approved_expense()`, which posts the balanced journal (`EXPENSE_CLAIM` reference)
   and links `journal_entry_id` on the claim in the same statement.
5. **Mark paid** records reimbursement settlement for owners and finance admins.
6. **Reports update** — the General Ledger, Trial Balance, P&L and VAT summary immediately include the new journal.

### Onboarding & entity switching

1. Sign in or create an account (Supabase Auth; profile created by trigger).
2. `getAuthContext()` loads the profile and memberships with per-entity roles.
3. New accounts with no memberships are routed to onboarding, which calls `create_entity_with_default_coa` and
   activates the new entity.
4. Users belonging to multiple entities switch from the top bar (web) or entity sheet (mobile); all entity-scoped
   queries refetch for the new workspace.

### Workforce & GPS shifts

1. Create a project with an optional location and coordinates.
2. Schedule a shift for a staff member on a project.
3. Staff clock in from mobile — `expo-location` captures GPS coordinates (or falls back gracefully when unavailable).
4. Clocking out marks the shift completed and records `sales_reported` and `field_notes`.
5. Managers see coverage and shift updates live across clients.

### Reporting & VAT

- Every posted journal line stores both transaction-currency and base-currency amounts, converted with
  `ROUND(amount × exchange_rate, 2)`.
- Trial Balance, P&L, Balance Sheet and VAT views aggregate the base amounts.
- The web Reports page adds period filters, charts, the balance-sheet equation check and CSV export per report.

---

## Scripts

### Root commands

| Command             | Description                                                  |
| ------------------- | ------------------------------------------------------------ |
| `npm run dev`       | Start the web portal dev server on port 3000                 |
| `npm run build`     | Production build of the web portal                           |
| `npm run start`     | Serve the production web build                               |
| `npm run typecheck` | TypeScript check for the web portal                          |
| `npm run db:start`  | Start local Supabase via CLI (`--workdir packages/database`) |
| `npm run db:reset`  | Reset local database and apply migrations + seed             |
| `npm run db:push`   | Push local migrations to the linked Supabase project         |

### By workspace

| Workspace              | Command                                                     | What it does                                         |
| ---------------------- | ----------------------------------------------------------- | ---------------------------------------------------- |
| `@nexledger/web`       | `npm run dev -w @nexledger/web`                             | Next.js dev server on port 3000                      |
| `@nexledger/web`       | `npm run build / start / typecheck -w @nexledger/web`       | Build, serve and type-check the portal               |
| `@nexledger/mobile`    | `npm run start -w @nexledger/mobile`                        | Expo dev server with QR code                         |
| `@nexledger/mobile`    | `npm run android / ios / web -w @nexledger/mobile`          | Launch on Android, iOS or web                        |
| `@nexledger/mobile`    | `npm run typecheck -w @nexledger/mobile`                    | `tsc --noEmit`                                       |
| `@nexledger/mobile`    | `npm run export:web -w @nexledger/mobile`                   | Production web bundle smoke test                     |
| `@nexledger/storybook` | `npm run dev -w @nexledger/storybook`                       | Docs site on port 3001 (assets synced automatically) |
| `@nexledger/storybook` | `npm run build / start / typecheck -w @nexledger/storybook` | Build, serve and type-check the docs site            |

---

## Environment variables

| Variable                               | Where                 | Required | Purpose                                           |
| -------------------------------------- | --------------------- | :------: | ------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `apps/web/.env.local` |   Yes    | Supabase project URL                              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/web/.env.local` |  Yes\*   | Publishable key from Project Settings → API Keys  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`        | `apps/web/.env.local` |    \*    | Legacy anon key, accepted as an alternative       |
| `EXPO_PUBLIC_SUPABASE_URL`             | `apps/mobile/.env`    |   Yes    | Supabase project URL (restart Expo after editing) |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/mobile/.env`    |  Yes\*   | Publishable key                                   |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY`        | `apps/mobile/.env`    |    \*    | Legacy anon key, accepted as an alternative       |

Only public/publishable keys belong in client env files. Never expose the Supabase service role key to the web or
mobile bundles.

---

## Further documentation

| Resource                                                     | Covers                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| [`apps/storybook/README.md`](apps/storybook/README.md)       | Documentation site structure, search, galleries and content workflow |
| [`apps/mobile/README.md`](apps/mobile/README.md)             | Mobile stack, navigation tree, screen map and device capabilities    |
| [`packages/database/README.md`](packages/database/README.md) | Supabase project configuration, migrations and seed                  |
| [`supabase_learn.md`](supabase_learn.md)                     | Step-by-step SQL walkthrough, RLS verification and demo data         |
| [`supabase_setup.md`](supabase_setup.md)                     | Supabase specification reference                                     |
| [`project_setup.md`](project_setup.md)                       | Project setup notes                                                  |

With the docs site running (`http://localhost:3001`), start at `/docs` for the introduction, `/docs/architecture`
for the system overview and `/docs/screens/web` or `/docs/screens/mobile` for the screenshot galleries.

---

## Known limitations

- **Seed receipts:** seeded claims reference receipt paths but the seed does not upload binary files. Those previews
  show “Receipt unavailable” until a new claim uploads a receipt.
- **Entity profile editing:** entity details are set at creation; there is no update UI for name, TRN or VAT rate yet.
- **Payments & reconciliation:** marking a claim paid changes status only. There is no bank payment posting or
  reconciliation workflow yet.
- **Invoicing & AR:** accounts exist and manual journals can record invoices, but there is no invoice builder or
  customer ledger.
- **Journal lifecycle:** the schema supports `draft` and `void`, but the UI currently posts live entries only.
- **Reports:** four core statements are implemented; cash-flow, budget-vs-actual and consolidated multi-entity reports
  are not.
- **Mobile connectivity:** the mobile app requires connectivity; there is no offline write queue or push notifications
  yet.
- **Database verification:** the SQL was authored against the Supabase specification and statically reviewed; run and
  verify it against your own Supabase project before production use.

---

## Production checklist

- [ ] Apply migrations and confirm RLS policies match your access requirements — by design, any authenticated user can
      create a new entity and becomes its owner.
- [ ] Create real users through Supabase Auth (never run `seed.sql` on production).
- [ ] Configure email confirmation and SMTP in Supabase Auth.
- [ ] Keep only publishable keys in client env files; store the service role key server-side only.
- [ ] Enable Supabase backups, logging and alerts; monitor Realtime connection limits.
- [ ] Add automated tests around accounting rules and RLS policies before changing ledger logic.
- [ ] Run `typecheck` and production `build` for web and mobile before deploying.

---

<div align="center">

**NexLedger** · Multi-Entity Finance & Workforce Operations ERP

[GitHub](https://github.com/NaveenMathramkott/NexLedger) · [Documentation](apps/storybook/README.md) · [Portfolio](https://naveenmathramkott.vercel.app)

<sub>Built with Next.js, Expo, Supabase and PostgreSQL.</sub>

</div>

<p align="right">
  <a href="https://naveenmathramkott.vercel.app"><strong>Portfolio ↗</strong></a>
</p>
