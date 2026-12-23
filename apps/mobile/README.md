# NexLedger Mobile

React Native **Expo SDK 58** app for NexLedger — the field-workforce + finance companion to the web ERP. It shares
`@nexledger/shared` (types, RBAC `can()`, accounting math, zod schemas) and talks to the same **Supabase** backend
(Auth, Postgres + RLS, RPCs, Storage and Realtime), so data entered on mobile appears on web instantly and vice versa.

Navigation is built with **React Navigation 7** (`@react-navigation/native`, `native-stack`, `bottom-tabs`) — no Expo
Router, no file-based routing.

## Features

- **Auth & onboarding** — email/password sign-in and sign-up (with email-confirmation handling), persistent session via
  AsyncStorage, and guided first-entity creation (`create_entity_with_default_coa` RPC) when a user has no memberships.
- **Role-aware navigation** — tab set adapts to the active role in the active entity (`owner`, `finance_admin`,
  `project_manager`, `field_staff`). Managers get Home / Claims / Approvals / Ledger / More; field staff get
  Home / Claims / Shifts / More.
- **Multi-entity workspace** — entity switcher in the top bar (bottom sheet), per-user remembered active entity, and
  Create Entity from Settings / More.
- **Dashboard** — dark navy hero, KPI stat cards, revenue vs expense and VAT charts (SVG), approval queue, recent
  journals, audit snapshot for managers; shift list, GPS clock-in/out and claim summary for field staff.
- **Expense claims** — submit claims with receipt photo (expo-image-picker → private `receipts` bucket), multi-currency
  with exchange rate, VAT amount; claim list/detail with signed receipt preview, auto-posted journal preview and status
  timeline; reject with reason, approve & post, mark paid.
- **Approvals** — permission-gated command center with pending/reviewed/all tabs, search, stats, inline approve/reject
  and mark-paid actions.
- **General Ledger** — posted/draft/void entries with stats and search, detail sheet with base-currency lines and
  balance check, plus **New Journal** with quick templates, dynamic debit/credit lines, FX conversion and live
  `validateJournalLines` balance check before posting via `post_journal_entry`.
- **Chart of Accounts** — grouped by type with live balances from `view_trial_balance`, add-account form
  (`accountSchema`).
- **Financial Reports** — Trial Balance, Profit & Loss (period picker, revenue/expense charts), Balance Sheet
  (`computeBalanceSheet`), and VAT Return summary from the reporting views.
- **Projects & Campaigns** — budget usage bars, approved/pending spend rollups, assigned staff avatars, optional GPS
  pin via expo-location; New Project form (`projectSchema`).
- **Workforce & Shifts** — schedule shifts (`shiftSchema`), scope/status filters, GPS clock-in/out for own shifts,
  complete/cancel shifts for managers, reported sales and scheduled hours.
- **Audit trail** — searchable/filterable immutable audit log with before/after JSON snapshots in a detail sheet.
- **Settings & team** — entity profile tiles, membership switcher, Supabase environment card, team members with role
  picker (`updateMemberRole`) and the role permission matrix.
- **Realtime** — Supabase `postgres_changes` subscriptions on `expense_claims`, `workforce_shifts` and
  `journal_entries` invalidate React Query caches so web/mobile edits sync live.
- **Mobile UX** — custom bottom tab bar, bottom-sheet pickers and calendar date field, confirm sheets, Sonner-like
  animated toasts, pull-to-refresh, skeletons and empty/error states. Palette and geometry mirror the web app
  (`src/theme.ts`).

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | Expo SDK 58 (`expo ~58.1.4`), React Native 0.88, React 19.3 |
| Navigation | React Navigation 7 (`native`, `native-stack`, `bottom-tabs`) |
| Data | `@supabase/supabase-js`, `@tanstack/react-query` 5 |
| Shared logic | `@nexledger/shared` workspace package (source-level import) |
| UI / device | `@expo/vector-icons` (Feather), `expo-linear-gradient`, `react-native-svg`, `expo-image-picker`, `expo-location`, `expo-haptics`, `react-native-safe-area-context` |

## Getting started

From the repository root:

```bash
npm install
```

Configure credentials in `apps/mobile/.env` (copy `.env.example`):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
# Older projects: EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

The web app reads its own env in `apps/web/.env.local` — see `SUPABASE_LEARN.md` for the full Supabase setup and
migrations.

Run the app:

```bash
npm run start -w @nexledger/mobile        # Expo dev server (QR for Expo Go / dev build)
npm run android -w @nexledger/mobile      # Android
npm run ios -w @nexledger/mobile          # iOS (macOS)
npm run web -w @nexledger/mobile          # Web preview
```

Validate:

```bash
npm run typecheck -w @nexledger/mobile
npm run export:web -w @nexledger/mobile   # production web bundle smoke check
```

### Demo accounts (if the seed migration was applied)

| Email | Password | Role |
| --- | --- | --- |
| `aisha@nexledger.demo` | `Demo@1234` | Owner (both entities) |
| `omar@nexledger.demo` | `Demo@1234` | Project Manager / Finance Admin |
| `priya@nexledger.demo` | `Demo@1234` | Field Staff (leads) |
| `daniel@nexledger.demo` | `Demo@1234` | Field Staff |

## Project structure

```
apps/mobile/
├── App.tsx                      # Providers, React Navigation stack + role-aware tabs
├── index.js                     # registerRootComponent
├── app.json                     # Expo config (permissions, plugins, splash)
├── metro.config.js              # Monorepo Metro resolution
└── src/
    ├── theme.ts                 # Design tokens mirrored from the web app
    ├── navigation/types.ts      # RootStackParamList + TabParamList
    ├── context/
    │   ├── AppContext.tsx       # Auth, memberships, active entity, sign out
    │   └── ToastContext.tsx     # Animated success/error/info toasts
    ├── lib/
    │   ├── supabase.ts          # Lazy client + env validation
    │   ├── api.ts               # All Supabase queries/RPCs/storage/realtime helpers
    │   ├── queries.ts           # Entity-scoped React Query hooks
    │   ├── realtime.ts          # useRealtimeSync()
    │   ├── format.ts            # Dates, times, currency helpers
    │   ├── location.ts          # Best-effort GPS capture
    │   └── useRefresh.ts        # Pull-to-refresh helper
    ├── components/
    │   ├── ui.tsx               # Screen, AppBar, Card, Button, Badge, StatCard, etc.
    │   ├── fields.tsx           # Bottom-sheet PickerField + calendar DateField
    │   ├── charts.tsx           # SVG bar/donut charts
    │   ├── TopBar.tsx           # Brand mark + entity switcher sheet
    │   ├── ConfirmSheet.tsx
    │   └── RejectClaimModal.tsx
    └── screens/
        ├── LoginScreen.tsx
        ├── CreateEntityScreen.tsx
        ├── DashboardScreen.tsx
        ├── ClaimsScreen.tsx / ClaimDetailScreen.tsx / ClaimFormScreen.tsx
        ├── ApprovalsScreen.tsx
        ├── LedgerScreen.tsx / NewJournalScreen.tsx
        ├── AccountsScreen.tsx / NewAccountScreen.tsx
        ├── ReportsScreen.tsx
        ├── ProjectsScreen.tsx / NewProjectScreen.tsx
        ├── WorkforceScreen.tsx / NewShiftScreen.tsx
        ├── AuditScreen.tsx
        ├── SettingsScreen.tsx
        └── MoreScreen.tsx
```

## Notes & limitations

- **Supabase-only** — there is no demo/localStorage backend. Without env vars the login screen shows a
  "Supabase not configured" warning.
- **Receipts** are stored privately in the `receipts` bucket at `{entity_id}/{user_id}/{filename}` and loaded through
  short-lived signed URLs. PDF/unknown types show the storage path instead of a preview.
- **GPS** capture is best-effort: if permission is denied or no fix is available, clock-in/out still succeeds without
  coordinates.
- **Role permissions** are enforced twice: `can(role, permission)` hides UI and Postgres RLS policies / RPC checks
  guard the data.
- **Reports** reflect posted journal entries from the `view_trial_balance`, `view_profit_and_loss` and
  `view_vat_summary` views; `computeBalanceSheet` derives the balance sheet from the trial balance.
- **Realtime** requires the Supabase Realtime publication to include `expense_claims`, `workforce_shifts` and
  `journal_entries` (enabled in the database migrations).
- The app was verified with `tsc --noEmit` and `expo export --platform web`; device/emulator smoke tests (camera,
  GPS, push-style realtime) need a real Supabase project and simulator/hardware.
