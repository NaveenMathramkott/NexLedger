import { ShieldAlert } from 'lucide-react';
import { ROLE_LABELS, type EntityRole } from '@nexledger/shared';
import Link from 'next/link';
import { Button } from './ui/button';

export function NoAccess({ role, resource }: { role: EntityRole | null; resource: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-600/10">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">You don&apos;t have access to {resource}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your role in this entity is <span className="font-medium text-foreground">{role ? ROLE_LABELS[role] : 'none'}</span>.
          Ask an owner or finance admin to upgrade your access if you need this area.
        </p>
        <Button asChild className="mt-5">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
