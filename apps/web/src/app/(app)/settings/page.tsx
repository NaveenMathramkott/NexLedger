'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Check,
  Database,
  FlaskConical,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  can,
  ENTITY_ROLES,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type EntityRole,
  type Permission,
} from '@nexledger/shared';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useInvalidateAll, useMembers } from '@/lib/queries';
import { cn, formatDate } from '@/lib/utils';
import { PageHeader } from '@/components/page-header';
import { Avatar } from '@/components/avatar';
import { CreateEntityDialog } from '@/components/create-entity-dialog';
import { RoleBadge } from '@/components/ui/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

const MATRIX_ROWS: Array<{ permission: Permission; label: string; description: string }> = [
  { permission: 'view_ledger', label: 'View general ledger', description: 'See posted journal entries and account balances.' },
  { permission: 'manage_ledger', label: 'Post journal entries', description: 'Create and post manual double-entry journals.' },
  { permission: 'view_reports', label: 'View financial reports', description: 'Trial balance, P&L, balance sheet and VAT summary.' },
  { permission: 'submit_claims', label: 'Submit expense claims', description: 'Submit reimbursement claims with receipts.' },
  { permission: 'review_claims', label: 'Approve / reject claims', description: 'Review claims; approval auto-posts to the ledger.' },
  { permission: 'mark_claims_paid', label: 'Mark claims paid', description: 'Settle approved staff reimbursements.' },
  { permission: 'manage_projects', label: 'Manage projects', description: 'Create projects and budgets.' },
  { permission: 'manage_shifts', label: 'Manage workforce shifts', description: 'Schedule shifts and update attendance.' },
  { permission: 'manage_accounts', label: 'Manage chart of accounts', description: 'Add new ledger accounts.' },
  { permission: 'manage_members', label: 'Manage members & roles', description: 'Invite users and change entity roles.' },
  { permission: 'view_audit', label: 'View audit trail', description: 'Read the immutable JSONB audit log.' },
  { permission: 'manage_entity', label: 'Manage entity settings', description: 'Entity profile, TRN and base currency.' },
];

export default function SettingsPage() {
  const router = useRouter();
  const { activeEntity, activeRole, memberships, auth, demo, refreshAuth, setActiveEntityId } = useApp();
  const { data: members = [], isLoading: membersLoading } = useMembers();
  const invalidate = useInvalidateAll();
  const [resetting, setResetting] = useState(false);

  const canManageMembers = can(activeRole, 'manage_members');

  const roleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: EntityRole }) => api.updateMemberRole(memberId, role),
    onSuccess: async (_data, vars) => {
      toast.success('Role updated', { description: `Member is now ${ROLE_LABELS[vars.role]}.` });
      await refreshAuth();
      void invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Unable to update role'),
  });

  const handleResetDemo = async () => {
    if (!api.resetDemo) return;
    const ok = window.confirm(
      'Wipe the browser sandbox? Every entity, account, journal, claim, project and shift stored in this browser will be deleted and you will be signed out. Your Supabase project is not touched.',
    );
    if (!ok) return;
    setResetting(true);
    try {
      await api.resetDemo();
      await refreshAuth();
      toast.success('Sandbox wiped — you are back to an empty workspace');
      router.replace('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to reset demo data');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Entity profile, team roles and environment for the active workspace. Roles are enforced by Postgres RLS in connected mode."
        actions={<CreateEntityDialog />}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Entity profile */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-600/10">
                <Building2 className="size-5" />
              </span>
              <div>
                <CardTitle className="text-[15px]">{activeEntity?.name ?? 'Entity'}</CardTitle>
                <CardDescription>{activeEntity?.legal_name || 'No legal name set'}</CardDescription>
              </div>
            </div>
            <Badge variant="default">Your role: {activeRole ? ROLE_LABELS[activeRole] : '—'}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Globe className="size-3" /> Base currency
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">{activeEntity?.base_currency ?? '—'}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">All reports are presented in this currency.</p>
              </div>
              <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <ShieldCheck className="size-3" /> UAE TRN
                </p>
                <p className="num mt-1 font-mono text-sm font-semibold text-foreground">
                  {activeEntity?.trn_number || 'Not registered'}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {activeEntity?.trn_number ? 'VAT-registered entity' : 'Add a 15-digit TRN to appear on tax invoices.'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <MapPin className="size-3" /> Country &amp; VAT rate
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {activeEntity?.country_code ?? 'AE'} · {activeEntity?.default_vat_rate ?? 5}% VAT
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Used as the default VAT rate on new claims.</p>
              </div>
              <div className="rounded-xl border border-border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <KeyRound className="size-3" /> Entity ID
                </p>
                <p className="mt-1 truncate font-mono text-xs font-semibold text-foreground">{activeEntity?.id ?? '—'}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Created {formatDate(activeEntity?.created_at)}</p>
              </div>
            </div>

            <Separator />

            <div>
              <p className="mb-2.5 text-xs font-semibold text-foreground">Your entities ({memberships.length})</p>
              <div className="space-y-2">
                {memberships.map((m) => {
                  const isActive = m.entity.id === activeEntity?.id;
                  return (
                    <div
                      key={m.entity.id}
                      className={cn(
                        'flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5',
                        isActive ? 'border-teal-300 bg-accent/50' : 'border-border',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold',
                          isActive ? 'bg-teal-600 text-white' : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {m.entity.base_currency}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">{m.entity.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {ROLE_LABELS[m.role]} · {m.entity.trn_number ? `TRN ${m.entity.trn_number}` : 'No TRN'}
                        </p>
                      </div>
                      {isActive ? (
                        <Badge variant="success">
                          <Check className="size-3" /> Active
                        </Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setActiveEntityId(m.entity.id)}>
                          Switch to entity
                        </Button>
                      )}
                    </div>
                  );
                })}
                {memberships.length === 0 && (
                  <p className="text-xs text-muted-foreground">You are not a member of any entity yet.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Environment */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {demo ? (
                  <>
                    <FlaskConical className="size-4 text-amber-600" /> Demo Sandbox
                  </>
                ) : (
                  <>
                    <Database className="size-4 text-emerald-600" /> Supabase connected
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {demo
                  ? 'No Supabase credentials detected — the sandbox starts empty and everything you create is saved in this browser only.'
                  : 'Live Postgres with row-level security, RPCs, storage and realtime.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-[11px] leading-relaxed text-muted-foreground">
              {demo ? (
                <>
                  <p>
                    Nothing is pre-seeded. Data you create is stored in <code className="rounded bg-muted px-1">localStorage</code>{' '}
                    under the key <code className="rounded bg-muted px-1">nexledger.demo.v4</code>. The sandbox mirrors the
                    RLS policies, <code className="rounded bg-muted px-1">post_journal_entry()</code>, the auto-post trigger
                    and reporting views so behaviour matches production. All dummy data lives in Supabase — follow{' '}
                    <code className="rounded bg-muted px-1">SUPABASE_LEARN.md</code> to set it up.
                  </p>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                    <p className="font-semibold">Switch to the live backend</p>
                    <p className="mt-1">
                      Add <code className="rounded bg-white/60 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                      <code className="rounded bg-white/60 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
                      <code className="rounded bg-white/60 px-1">apps/web/.env.local</code>, then restart the dev server.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Authentication, row-level security, storage buckets and realtime subscriptions are live. Changes made
                    by mobile field staff appear here instantly.
                  </p>
                  <p>
                    Signed in as <span className="font-medium text-foreground">{auth?.profile.email}</span>.
                  </p>
                </>
              )}
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <span>Signed-in identity</span>
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <Mail className="size-3.5" /> {auth?.profile.email}
                </span>
              </div>
            </CardContent>
          </Card>

          {demo && (
            <Card className="border-rose-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-rose-800">
                  <AlertTriangle className="size-4" /> Wipe sandbox data
                </CardTitle>
                <CardDescription>
                  Delete everything stored in this browser (entities, chart of accounts, journals, claims, projects and
                  shifts) and start again from an empty sandbox. Your Supabase project is not affected.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="destructive" onClick={handleResetDemo} disabled={resetting} className="w-full">
                  {resetting ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Wipe sandbox &amp; sign out
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Members */}
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Users className="size-4.5" />
            </span>
            <div>
              <CardTitle className="text-[15px]">Team members &amp; roles</CardTitle>
              <CardDescription>
                Roles are per entity — the same person can be an Owner in one entity and Field Staff in another.
              </CardDescription>
            </div>
          </div>
          <Badge variant="secondary">{members.filter((m) => m.is_active).length} active</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {membersLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
          ) : members.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
              No members in this entity yet.
            </p>
          ) : (
            members.map((m) => {
              const isSelf = m.user_id === auth?.profile.id;
              return (
                <div
                  key={m.id}
                  className="flex flex-col gap-3 rounded-xl border border-border p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={m.profile?.full_name} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-foreground">
                        <span className="truncate">{m.profile?.full_name ?? 'Member'}</span>
                        {isSelf && <Badge variant="outline">You</Badge>}
                        {!m.is_active && <Badge variant="secondary">Inactive</Badge>}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {m.profile?.email ?? '—'} · joined {formatDate(m.joined_at)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{ROLE_DESCRIPTIONS[m.role]}</p>
                    </div>
                  </div>
                  {canManageMembers ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Select
                        value={m.role}
                        onValueChange={(role) =>
                          roleMutation.mutate({ memberId: m.id, role: role as EntityRole })
                        }
                        disabled={roleMutation.isPending || !m.is_active}
                      >
                        <SelectTrigger className="w-[170px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ENTITY_ROLES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <RoleBadge role={m.role} />
                  )}
                </div>
              );
            })
          )}
          {!canManageMembers && (
            <p className="pt-1 text-[11px] text-muted-foreground">
              Only Owners and Finance Admins can change member roles. You can still create your own new entity above,
              where you become the Owner.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Permission matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[15px]">Role permission matrix</CardTitle>
          <CardDescription>
            The same matrix is used by the UI (<code className="rounded bg-muted px-1">can()</code>) and mirrored in
            Postgres RLS policies via <code className="rounded bg-muted px-1">has_entity_role()</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 text-left font-semibold">Capability</th>
                  {ENTITY_ROLES.map((r) => (
                    <th key={r} className="px-3 py-2.5 text-center font-semibold">
                      {ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIX_ROWS.map((row) => (
                  <tr key={row.permission} className="border-t border-border/60">
                    <td className="px-3.5 py-2.5">
                      <p className="text-[13px] font-medium text-foreground">{row.label}</p>
                      <p className="text-[11px] text-muted-foreground">{row.description}</p>
                    </td>
                    {ENTITY_ROLES.map((r) => {
                      const allowed = can(r, row.permission);
                      return (
                        <td key={r} className="px-3 py-2.5 text-center">
                          {allowed ? (
                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                              <Check className="size-3.5" />
                            </span>
                          ) : (
                            <span className="inline-block size-1.5 rounded-full bg-slate-300" aria-label="Not allowed" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-[11px] text-muted-foreground">
        <Plus className="size-3.5" />
        Need a separate set of books for another company or a different base currency? Use{' '}
        <span className="font-medium text-foreground">New Entity</span> above — it seeds a fresh VAT-ready chart of
        accounts and isolates all data with its own entity ID.
      </div>
    </div>
  );
}
