'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Landmark, Loader2, LogOut } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { AppShell } from '@/components/app-shell';
import { CreateEntityDialog } from '@/components/create-entity-dialog';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/avatar';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
      <div className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-900/20">
        <Landmark className="size-5" />
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading your workspace…
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { loading, auth, memberships, demo, signOut } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !auth) router.replace('/login');
  }, [loading, auth, router]);

  if (loading || !auth) return <FullScreenLoader />;

  if (memberships.length === 0) {
    return (
      <div className="bg-grid flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
            <Building2 className="size-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Welcome to NexLedger, {auth.profile.full_name.split(' ')[0]}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Your account isn&apos;t part of any entity yet. Create your first company to get a VAT-ready UAE chart of
            accounts, or ask an owner to invite you.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
            <CreateEntityDialog
              trigger={
                <Button size="lg">
                  <Building2 /> Create my first entity
                </Button>
              }
            />
            <Button
              variant="outline"
              size="lg"
              onClick={async () => {
                await signOut();
                router.replace('/login');
              }}
            >
              <LogOut /> Sign out
            </Button>
          </div>
          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Avatar name={auth.profile.full_name} size="sm" />
            <span>
              {auth.profile.email} · {demo ? 'Demo Sandbox' : 'Supabase Auth'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
