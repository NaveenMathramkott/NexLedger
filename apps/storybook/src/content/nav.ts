export interface NavPage {
  /** Route slug under /docs. Empty string is the docs introduction (/docs). */
  slug: string;
  title: string;
  /** Short label used in sidebars, search and prev/next. */
  navTitle: string;
  description: string;
  group: string;
  keywords: string[];
}

export interface NavGroup {
  id: string;
  title: string;
  icon: string;
  pages: NavPage[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'start',
    title: 'Getting Started',
    icon: 'rocket',
    pages: [
      {
        slug: '',
        title: 'Introduction to NexLedger',
        navTitle: 'Introduction',
        description:
          'A multi-entity, multi-currency ERP and workforce operations platform for UAE project businesses — Next.js web portal, Expo mobile app and Supabase backend.',
        group: 'Getting Started',
        keywords: ['overview', 'what is nexledger', 'erp', 'uae', 'vat', 'features', 'monorepo', 'product'],
      },
      {
        slug: 'getting-started',
        title: 'Quickstart',
        navTitle: 'Quickstart',
        description:
          'Run NexLedger locally end to end: install workspaces, provision Supabase, apply migrations and seed data, then launch the web portal and mobile app.',
        group: 'Getting Started',
        keywords: ['install', 'setup', 'run', 'supabase', 'migrations', 'seed', 'env', 'demo accounts', 'expo'],
      },
      {
        slug: 'project-structure',
        title: 'Project Structure',
        navTitle: 'Project Structure',
        description:
          'How the npm workspaces monorepo is organised: apps/web, apps/mobile, apps/storybook, packages/shared and packages/database, plus scripts and conventions.',
        group: 'Getting Started',
        keywords: ['monorepo', 'workspaces', 'folders', 'scripts', 'packages', 'conventions', 'environment'],
      },
    ],
  },
  {
    id: 'architecture',
    title: 'Architecture',
    icon: 'boxes',
    pages: [
      {
        slug: 'architecture',
        title: 'System Architecture',
        navTitle: 'System Overview',
        description:
          'The full picture: clients, shared domain package, Supabase services and PostgreSQL — how data, auth, realtime and accounting rules flow between them.',
        group: 'Architecture',
        keywords: ['system', 'diagram', 'data flow', 'react query', 'realtime', 'layers', 'tech stack'],
      },
      {
        slug: 'supabase',
        title: 'Supabase Integration',
        navTitle: 'Supabase Integration',
        description:
          'How the web and mobile clients connect to Supabase: environment validation, session storage, the Backend API surface, storage signed URLs and Realtime invalidation.',
        group: 'Architecture',
        keywords: ['supabase', 'auth', 'client', 'backend', 'api', 'storage', 'realtime', 'react query', 'session'],
      },
      {
        slug: 'database',
        title: 'Database Schema',
        navTitle: 'Database Schema',
        description:
          'The ten PostgreSQL tables, enums and relationships that model entities, chart of accounts, double-entry journals, projects, shifts, expense claims and audit logs.',
        group: 'Architecture',
        keywords: ['postgres', 'schema', 'tables', 'erd', 'enums', 'sql', 'migrations', 'indexes', 'seed'],
      },
      {
        slug: 'security',
        title: 'Security, RLS & RBAC',
        navTitle: 'Security & RLS',
        description:
          'Defence in depth: role-based access control shared by UI and Postgres Row-Level Security, storage folder policies, audit triggers and explicit API grants.',
        group: 'Architecture',
        keywords: ['security', 'rls', 'rbac', 'roles', 'permissions', 'policies', 'audit', 'storage', 'owner', 'finance admin', 'project manager', 'field staff'],
      },
      {
        slug: 'rpc-functions',
        title: 'RPCs & Triggers',
        navTitle: 'RPCs & Triggers',
        description:
          'Server-side database logic: atomic post_journal_entry, one-call create_entity_with_default_coa, the auto-posting trigger for approved claims and audit logging.',
        group: 'Architecture',
        keywords: ['rpc', 'function', 'trigger', 'post_journal_entry', 'create_entity_with_default_coa', 'auto_post_approved_expense', 'plpgsql', 'audit'],
      },
      {
        slug: 'accounting-engine',
        title: 'Accounting Engine',
        navTitle: 'Accounting Engine',
        description:
          'Double-entry rules, the default UAE chart of accounts, multi-currency conversion, VAT treatment and the shared computations behind Trial Balance, P&L, Balance Sheet and VAT reports.',
        group: 'Architecture',
        keywords: ['accounting', 'double entry', 'chart of accounts', 'trial balance', 'profit and loss', 'balance sheet', 'vat', 'currency', 'views', 'reports'],
      },
    ],
  },
  {
    id: 'applications',
    title: 'Applications',
    icon: 'layout',
    pages: [
      {
        slug: 'web-app',
        title: 'Web Application',
        navTitle: 'Web App',
        description:
          'The Next.js 16 App Router portal: route map, auth gate, app shell, forms and tables, React Query data layer and the finance/operations features for managers and finance teams.',
        group: 'Applications',
        keywords: ['web', 'nextjs', 'react', 'tailwind', 'radix', 'charts', 'routes', 'app shell', 'dashboard'],
      },
      {
        slug: 'mobile-app',
        title: 'Mobile Application',
        navTitle: 'Mobile App',
        description:
          'The Expo SDK 58 React Native app: React Navigation stack and role-aware bottom tabs, screen map, receipt uploads, GPS clock-in, realtime sync and offline-tolerant UX.',
        group: 'Applications',
        keywords: ['mobile', 'expo', 'react native', 'react navigation', 'sdk 58', 'gps', 'camera', 'receipt', 'tabs', 'screens'],
      },
      {
        slug: 'shared-package',
        title: 'Shared Package',
        navTitle: 'Shared Package',
        description:
          'The @nexledger/shared workspace consumed by both clients: domain types, permission matrix, currency helpers, zod form schemas and the pure accounting engine.',
        group: 'Applications',
        keywords: ['shared', 'types', 'zod', 'schemas', 'permissions', 'currency', 'accounting', 'typescript'],
      },
      {
        slug: 'design-system',
        title: 'Design System',
        navTitle: 'Design System',
        description:
          'One visual language across web and mobile: teal and navy palette, surface and status tokens, typography, radius and shadow, components, motion and interaction patterns.',
        group: 'Applications',
        keywords: ['design', 'ui', 'ux', 'palette', 'colors', 'tokens', 'typography', 'components', 'motion', 'toasts', 'responsive'],
      },
    ],
  },
  {
    id: 'flows',
    title: 'Interaction Flows',
    icon: 'workflow',
    pages: [
      {
        slug: 'flows/expense-to-ledger',
        title: 'Expense-to-Ledger Flow',
        navTitle: 'Expense to Ledger',
        description:
          'The signature workflow: a field staff member submits an expense with a receipt, a manager approves, Postgres posts a balanced journal automatically, and reports update live.',
        group: 'Interaction Flows',
        keywords: ['flow', 'expense', 'claim', 'approval', 'journal', 'receipt', 'reimbursement', 'trigger', 'sequence'],
      },
      {
        slug: 'flows/onboarding',
        title: 'Auth & Onboarding Flow',
        navTitle: 'Auth & Onboarding',
        description:
          'Sign in, sign up, session restoration, the zero-membership onboarding path that creates a first entity with a default chart of accounts, and entity switching.',
        group: 'Interaction Flows',
        keywords: ['flow', 'login', 'signup', 'auth', 'onboarding', 'create entity', 'switch entity', 'team', 'roles'],
      },
      {
        slug: 'flows/workforce',
        title: 'Workforce & GPS Shift Flow',
        navTitle: 'Workforce & Shifts',
        description:
          'From creating projects and scheduling shifts to GPS-verified clock-in, field sales reporting and shift completion across the web and mobile apps.',
        group: 'Interaction Flows',
        keywords: ['flow', 'workforce', 'shift', 'gps', 'clock in', 'clock out', 'project', 'location', 'attendance'],
      },
      {
        slug: 'flows/reporting',
        title: 'Reporting & VAT Flow',
        navTitle: 'Reporting & VAT',
        description:
          'How posted journals drive the Trial Balance, Profit & Loss, Balance Sheet and UAE 5% VAT return views, how multi-currency conversion works, and how CSV exports are produced.',
        group: 'Interaction Flows',
        keywords: ['flow', 'reporting', 'reports', 'trial balance', 'p&l', 'balance sheet', 'vat', 'csv', 'currency', 'dashboards'],
      },
    ],
  },
  {
    id: 'reference',
    title: 'Reference',
    icon: 'book',
    pages: [
      {
        slug: 'screens/web',
        title: 'Web Screens Gallery',
        navTitle: 'Web Screens',
        description:
          'Every major screen of the Next.js portal — dashboard, claims, approvals, ledger, accounts, reports, projects, workforce, audit and settings — captured in one gallery.',
        group: 'Reference',
        keywords: ['screens', 'gallery', 'screenshots', 'web', 'ui', 'showcase'],
      },
      {
        slug: 'screens/mobile',
        title: 'Mobile Screens Gallery',
        navTitle: 'Mobile Screens',
        description:
          'Every mobile screen in the Expo app — auth, dashboards, claims, approvals, journal entry, accounts, reports, projects, shifts, audit and settings — captured in one gallery.',
        group: 'Reference',
        keywords: ['screens', 'gallery', 'screenshots', 'mobile', 'expo', 'ui', 'showcase'],
      },
      {
        slug: 'roadmap',
        title: 'Limitations & Roadmap',
        navTitle: 'Limitations & Roadmap',
        description:
          'Honest notes on what is intentionally out of scope today, known limitations to address before production, and the next capabilities planned for NexLedger.',
        group: 'Reference',
        keywords: ['limitations', 'roadmap', 'production', 'checklist', 'future', 'known issues', 'todo'],
      },
    ],
  },
];

export const ALL_PAGES: NavPage[] = NAV_GROUPS.flatMap((group) => group.pages);

export function hrefFor(slug: string): string {
  return slug ? `/docs/${slug}` : '/docs';
}

export function titleForSlug(slug: string): string {
  return slug.replace(/^\/+/, '');
}

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/docs') return '';
  return pathname.replace(/^\/docs\/?/, '').replace(/\/$/, '');
}

export function getPageBySlug(slug: string): NavPage | undefined {
  return ALL_PAGES.find((p) => p.slug === slug);
}

export function getNeighbours(slug: string): { prev?: NavPage; next?: NavPage } {
  const index = ALL_PAGES.findIndex((p) => p.slug === slug);
  if (index === -1) return {};
  return { prev: ALL_PAGES[index - 1], next: ALL_PAGES[index + 1] };
}

export function getGroupForSlug(slug: string): NavGroup | undefined {
  return NAV_GROUPS.find((g) => g.pages.some((p) => p.slug === slug));
}
