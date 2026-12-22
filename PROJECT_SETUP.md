# NexLedger — Multi-Entity, Multi-Currency ERP & Workforce Operations Platform

**NexLedger** is a full-stack, multi-tenant Enterprise Resource Planning (ERP) and field workforce operations platform built with **Next.js (Web)**, **React Native Expo (Mobile)**, and **Supabase (PostgreSQL)**.

Designed to replace fragmented spreadsheets, WhatsApp approvals, and manual bookkeeping, NexLedger unifies double-entry financial accounting, multi-currency transactions, UAE VAT reporting, and field staff operations into a single real-time ecosystem.

---

## 🎯 Project Scope

NexLedger is architected as a dual-client platform sharing a unified PostgreSQL backend, strict Row-Level Security (RLS), and real-time event streams:

### 1. Web Application (Next.js — Admin, Finance & Operations Portal)

Built for internal finance teams, project managers, and executives:

- **Multi-Entity & Multi-Currency Management:** Manage multiple subsidiary companies or branches from one account with base currency support (e.g., AED, USD, EUR) and automatic exchange rate conversion.
- **Double-Entry Accounting Engine:** Full Chart of Accounts (Assets, Liabilities, Equity, Revenue, Expenses) and General Ledger enforcing strict accounting integrity (`Total Debits = Total Credits`).
- **Automated Financial Reporting:** Real-time SQL Views generating **Trial Balance**, **Profit & Loss (P&L)**, **Balance Sheet**, and **UAE 5% VAT Return Summaries**.
- **Accounts Receivable & Payable:** Client invoicing, vendor bill tracking, payment reconciliation, and aging reports.
- **Approval Command Center:** Multi-stage approval workflows (`Draft → Submitted → Manager Approved → Posted to Ledger`) for staff reimbursements, cash advances, and procurement requests.

### 2. Mobile Application (React Native Expo — Field Workforce & Manager App)

Built for external field staff (promoters, merchandisers, event staff, technicians) and on-the-go managers:

- **Shift & Assignment Management:** View upcoming event/site assignments, job briefs, and schedules.
- **GPS-Verified Attendance:** Clock-in and clock-out at assigned client locations with geolocation capture.
- **Instant Expense & Receipt Submission:** Snap photos of receipts directly from the camera, upload to encrypted cloud storage, and submit reimbursement or cash advance requests.
- **Push Notifications & Live Status:** Receive real-time updates when shifts are assigned or expense claims are approved/paid.
- **Field Sales & Activity Reporting:** Submit end-of-shift sales numbers, stock counts, or client feedback directly from the field.

---

## 🔄 End-to-End Application Flow

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER (TypeScript)                           │
├──────────────────────────────────────┬──────────────────────────────────────┤
│      Next.js Web App (App Router)    │    React Native Expo (iOS/Android)   │
│  • Finance & General Ledger          │  • Field Staff Onboarding & Shifts   │
│  • Multi-Entity Switcher             │  • GPS Clock-In / Clock-Out          │
│  • Financial Statements & VAT        │  • Camera Receipt & Expense Upload   │
│  • Approval Queues & Invoicing       │  • Sales Reporting & Push Alerts     │
└──────────────────┬───────────────────┴──────────────────┬───────────────────┘
                   │          Supabase JS SDK             │
                   └──────────────────┬───────────────────┘
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    BACKEND & DATABASE LAYER (Supabase)                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  • Supabase Auth: JWT authentication + Role-Based Access Control (RBAC)     │
│  • PostgreSQL RLS: Multi-tenant data isolation per Entity & User Role       │
│  • PL/pgSQL RPCs: Atomic double-entry journal posting & balance validation  │
│  • DB Triggers: Auto-post approved expenses to General Ledger + Audit Logs  │
│  • SQL Views: Live Trial Balance, P&L, Balance Sheet & VAT Calculations     │
│  • Supabase Storage: Private buckets with signed URLs for receipts/IDs      │
│  • Supabase Realtime: Live dashboard sync between Mobile & Web clients      │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Core Operational Lifecycle Example (Expense-to-Ledger Flow)

1. **Submission (Mobile):** A field promoter uploads a receipt photo via the **Expo App** and submits an `AED 250` transport claim under _Entity A_.
2. **Notification (Realtime):** The claim status is set to `SUBMITTED`, triggering a real-time update on the Project Manager's **Next.js Web Dashboard**.
3. **Approval (Web):** The Project Manager reviews the receipt (via a temporary signed URL) and clicks **Approve**.
4. **Automated Accounting (PostgreSQL Trigger + RPC):**
   - A database trigger invokes an atomic PL/pgSQL function.
   - It debits _Travel & Transport Expense (5020)_ for `AED 238.10`, debits _Input VAT Recoverable (1050)_ for `AED 11.90`, and credits _Staff Reimbursements Payable (2010)_ for `AED 250.00`.
   - An immutable record is written to `audit_logs`.
5. **Instant Reporting (SQL Views):** The company's **Trial Balance**, **P&L**, and **VAT Report** update automatically with zero manual data entry.

---

## 🏢 Where This Application Can Be Implemented

NexLedger is designed to solve real operational bottlenecks across industries that combine **project-based billing, multi-branch accounting, and distributed workforces**:

- **Event Management, Staffing & Activation Agencies:** Managing hundreds of freelance promoters, models, and hostesses across mall activations, exhibitions, and brand campaigns (attendance, contracts, payouts, and client invoicing).
- **Facility Management & Field Maintenance Companies:** Tracking technician site visits, spare-part reimbursements, AMC contracts, and multi-client billing.
- **Retail & FMCG Distribution Networks:** Coordinating field merchandisers, daily store sales reporting, petty cash advances, and regional branch P&Ls.
- **Consulting & Contracting Firms:** Managing multi-entity holding structures, project-level profitability, employee expenses, and VAT-compliant invoicing.
- **Logistics & Last-Mile Delivery Operations:** Tracking driver fuel/toll claims, shift logs, and fleet operating expenses in real time.

---

## 🛠️ Tech Stack

- **Web Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI, Recharts / TanStack Table, Vite
- **Mobile Frontend:** React Native, Expo (Expo Router), TypeScript, NativeWind, Expo Camera & Location
- **Backend & Database:** Supabase (PostgreSQL 15+, Auth, Realtime, Edge Functions, Storage)
- **State & Data Fetching:** TanStack Query (React Query) + Zustand

---

## 📂 Proposed Monorepo Structure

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
├── SUPABASE_LEARN.md           Fresher-friendly, step-by-step Supabase setup & learning guide
└── package.json                npm workspaces root
```

---

## 🚀 Key PostgreSQL & Supabase Engineering Highlights

- **Zero Floating-Point Errors:** All financial amounts and exchange rates use strict `NUMERIC(14, 2)` and `NUMERIC(10, 6)` types.
- **Database-Enforced Accounting Rules:** `CHECK` constraints and PL/pgSQL functions guarantee that unbalanced journal entries are rejected at the database level.
- **Multi-Tenant Security:** Custom helper functions (`is_entity_member()`, `has_entity_role()`) inside PostgreSQL RLS policies ensure users can never access financial records outside their assigned entities.
- **Auditability:** Every financial mutation is logged automatically via database triggers with actor ID, timestamp, and before/after JSONB snapshots.

---

## 🗺️ Development Roadmap

- [ ] **Phase 1: Database & Security Foundation** — Multi-entity schema, Chart of Accounts, Double-Entry Ledger tables, and multi-tenant RLS policies.
- [ ] **Phase 2: Accounting Engine & SQL Views** — Atomic `post_journal_entry` RPC, auto-posting triggers, and SQL Views for Trial Balance, P&L, and VAT.
- [ ] **Phase 3: Next.js Web ERP** — Entity switcher, ledger explorer, invoice builder, approval queues, and executive financial dashboard.
- [ ] **Phase 4: React Native Expo App** — Field staff login, shift check-in with geolocation, camera receipt upload, and push notifications.
- [ ] **Phase 5: Demo Sandbox Mode** — Seeded multi-currency sample company with one-click role switching (`Finance Admin`, `Project Manager`, `Field Staff`) for live portfolio walkthroughs.
