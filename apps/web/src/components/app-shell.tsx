'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarClock,
  Inbox,
  Landmark,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { can, ROLE_DESCRIPTIONS, ROLE_LABELS, type Permission } from '@nexledger/shared';
import { useApp } from '@/lib/app-context';
import { useClaims } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { useRealtimeSync } from '@/hooks/use-realtime';
import { useUIStore } from '@/store/ui';
import { Avatar } from './avatar';
import { DemoSwitcher } from './demo-switcher';
import { EntitySwitcher } from './entity-switcher';
import { Button } from './ui/button';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
  badge?: 'approvals';
  exact?: boolean;
  hideInNav?: boolean;
}

const NAV: Array<{ group: string; items: NavItem[] }> = [
  {
    group: 'Overview',
    items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    group: 'Finance',
    items: [
      { href: '/approvals', label: 'Approvals', icon: Inbox, permission: 'review_claims', badge: 'approvals' },
      { href: '/claims', label: 'Expense Claims', icon: ReceiptText },
      { href: '/ledger', label: 'General Ledger', icon: BookOpen, permission: 'view_ledger', exact: true },
      { href: '/ledger/new', label: 'New Journal Entry', icon: BookOpen, permission: 'manage_ledger', hideInNav: true },
      { href: '/accounts', label: 'Chart of Accounts', icon: ListTree },
      { href: '/reports', label: 'Financial Reports', icon: BarChart3, permission: 'view_reports' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { href: '/projects', label: 'Projects', icon: Briefcase },
      { href: '/workforce', label: 'Workforce & Shifts', icon: CalendarClock },
    ],
  },
  {
    group: 'Governance',
    items: [
      { href: '/audit', label: 'Audit Trail', icon: ShieldCheck, permission: 'view_audit' },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/approvals': 'Approval Command Center',
  '/claims': 'Expense Claims',
  '/ledger': 'General Ledger',
  '/ledger/new': 'New Journal Entry',
  '/accounts': 'Chart of Accounts',
  '/reports': 'Financial Reports',
  '/projects': 'Projects & Campaigns',
  '/workforce': 'Workforce & Shifts',
  '/audit': 'Audit Trail',
  '/settings': 'Settings',
};

function titleFor(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  const match = Object.keys(PAGE_TITLES)
    .filter((k) => pathname.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_TITLES[match] : 'NexLedger';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { auth, activeEntity, activeRole, demo, signOut } = useApp();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const { data: claims } = useClaims();
  useRealtimeSync();

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname, setSidebarOpen]);

  useEffect(() => {
    if (sidebarOpen) {
      const original = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [sidebarOpen]);

  const pendingCount =
    activeRole && can(activeRole, 'review_claims')
      ? (claims ?? []).filter((c) => c.status === 'submitted').length
      : 0;

  const visibleGroups = NAV.map((g) => ({
    ...g,
    items: g.items.filter((item) => {
      if (item.hideInNav) return false;
      if (item.permission && !can(activeRole, item.permission)) return false;
      return true;
    }),
  })).filter((g) => g.items.length > 0);

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const pageTitle = titleFor(pathname);
  const isStaff = activeRole === 'field_staff';

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200 ease-out lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-sidebar-border px-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-lg shadow-teal-950/40">
              <Landmark className="size-[18px]" />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight text-white">NexLedger</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-sidebar-muted">
                Finance &amp; Workforce
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-sidebar-muted transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {visibleGroups.map((group) => (
            <div key={group.group}>
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted/80">
                {group.group}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isActive(item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors',
                          active
                            ? 'bg-sidebar-accent text-white shadow-[inset_0_0_0_1px_rgba(94,234,212,0.14)]'
                            : 'text-sidebar-muted hover:bg-white/[0.06] hover:text-white',
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-teal-400" />
                        )}
                        <Icon
                          className={cn(
                            'size-[17px] shrink-0 transition-colors',
                            active ? 'text-teal-300' : 'text-sidebar-muted group-hover:text-teal-300',
                          )}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge === 'approvals' && pendingCount > 0 && (
                          <span className="num inline-flex min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                            {pendingCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-3 border-t border-sidebar-border p-4">
          {demo && (
            <div className="flex items-start gap-2 rounded-xl bg-white/[0.05] px-3 py-2.5 text-[11px] leading-relaxed text-sidebar-muted">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-amber-300" />
              <span>
                <span className="font-medium text-sidebar-foreground">Demo Sandbox.</span> Empty browser workspace —
                nothing is pre-seeded. Everything you create is saved in this browser only.
              </span>
            </div>
          )}
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
            <Avatar name={auth?.profile.full_name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-white">{auth?.profile.full_name}</p>
              <p className="truncate text-[11px] text-sidebar-muted">
                {activeRole ? ROLE_LABELS[activeRole] : 'Member'}
                {activeEntity ? ` · ${activeEntity.base_currency}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="cursor-pointer rounded-lg p-1.5 text-sidebar-muted transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
            </button>
          </div>
          {activeRole && (
            <p className="px-1 text-[10px] leading-relaxed text-sidebar-muted/70">{ROLE_DESCRIPTIONS[activeRole]}</p>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-h-screen flex-col lg:pl-[268px]">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md md:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </Button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{pageTitle}</p>
            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
              {isStaff ? 'My workspace' : activeEntity ? `${activeEntity.name} · ${activeEntity.base_currency} books` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {demo ? (
              <DemoSwitcher />
            ) : (
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                Live · Realtime
              </span>
            )}
            <EntitySwitcher compact={false} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
