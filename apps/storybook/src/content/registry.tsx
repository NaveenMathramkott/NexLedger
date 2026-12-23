import type { ComponentType } from 'react';
import { ALL_PAGES, type NavPage } from '@/content/nav';
import {
  AccountingEnginePage,
  ArchitecturePage,
  RpcTriggersPage,
  SecurityPage,
  SupabasePage,
} from '@/content/pages/architecture';
import {
  DesignSystemPage,
  MobileAppPage,
  SharedPackagePage,
  WebAppPage,
} from '@/content/pages/apps';
import { DatabasePage } from '@/content/pages/database';
import {
  ExpenseToLedgerFlowPage,
  OnboardingFlowPage,
  ReportingFlowPage,
  WorkforceFlowPage,
} from '@/content/pages/flows';
import { MobileScreensPage, RoadmapPage, WebScreensPage } from '@/content/pages/reference';
import {
  IntroductionPage,
  ProjectStructurePage,
  QuickstartPage,
} from '@/content/pages/start';

/**
 * Maps every documentation slug from `nav.ts` to its server-rendered content component.
 * Keys are the exact `NavPage.slug` values (empty string for `/docs`).
 */
export const PAGE_CONTENT: Record<string, ComponentType> = {
  '': IntroductionPage,
  'getting-started': QuickstartPage,
  'project-structure': ProjectStructurePage,
  architecture: ArchitecturePage,
  supabase: SupabasePage,
  database: DatabasePage,
  security: SecurityPage,
  'rpc-functions': RpcTriggersPage,
  'accounting-engine': AccountingEnginePage,
  'web-app': WebAppPage,
  'mobile-app': MobileAppPage,
  'shared-package': SharedPackagePage,
  'design-system': DesignSystemPage,
  'flows/expense-to-ledger': ExpenseToLedgerFlowPage,
  'flows/onboarding': OnboardingFlowPage,
  'flows/workforce': WorkforceFlowPage,
  'flows/reporting': ReportingFlowPage,
  'screens/web': WebScreensPage,
  'screens/mobile': MobileScreensPage,
  roadmap: RoadmapPage,
};

export function getPageContent(slug: string): { page: NavPage; Content: ComponentType } | null {
  const page = ALL_PAGES.find((p) => p.slug === slug);
  const Content = PAGE_CONTENT[slug];
  if (!page || !Content) return null;
  return { page, Content };
}

/** Non-empty slugs for `generateStaticParams` on `/docs/[...slug]`. */
export const STATIC_SLUGS: string[][] = ALL_PAGES.filter((p) => p.slug !== '').map((p) => p.slug.split('/'));
