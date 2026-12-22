'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Building2,
  FlaskConical,
  Landmark,
  Loader2,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  UserRound,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from '@nexledger/shared';
import { api, DEMO_MODE } from '@/lib/api';
import { DEMO_ACCOUNTS } from '@/lib/api/demo';
import { useApp } from '@/lib/app-context';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const FEATURES = [
  {
    icon: BookOpenCheck,
    title: 'Double-entry engine, enforced in Postgres',
    text: 'Every journal must balance; approved expense claims auto-post Dr Expense + Dr Input VAT / Cr Staff Payable.',
  },
  {
    icon: ReceiptText,
    title: 'Approval command center',
    text: 'Submitted field claims land instantly with receipt previews and a live preview of the ledger impact.',
  },
  {
    icon: ShieldCheck,
    title: 'Multi-entity RBAC & audit trail',
    text: 'Strict row-level isolation per entity and role, with an immutable JSONB audit log for every mutation.',
  },
  {
    icon: Zap,
    title: 'Real-time statements & UAE 5% VAT',
    text: 'Trial balance, P&L, balance sheet and VAT return summaries recalculate the moment entries post.',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { auth, loading, refreshAuth, switchDemoUser } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [submitting, setSubmitting] = useState(false);
  const [personaBusy, setPersonaBusy] = useState<string | null>(null);

  const signInForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const signUpForm = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { full_name: '', email: '', password: '' },
  });

  useEffect(() => {
    if (!loading && auth) router.replace('/dashboard');
  }, [auth, loading, router]);

  const afterAuth = () => {
    router.replace('/dashboard');
  };

  const onSignIn = async (values: LoginInput) => {
    setSubmitting(true);
    try {
      await api.signIn(values.email, values.password);
      await refreshAuth();
      toast.success('Welcome back');
      afterAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const onSignUp = async (values: SignUpInput) => {
    setSubmitting(true);
    try {
      await api.signUp(values);
      await refreshAuth();
      toast.success('Account created');
      afterAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePersona = async (userId: string, name: string) => {
    if (!switchDemoUser || personaBusy) return;
    setPersonaBusy(userId);
    try {
      await switchDemoUser(userId);
      toast.success(`Signed in as ${name}`);
      afterAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to start demo session');
    } finally {
      setPersonaBusy(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand / value panel */}
      <section className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-[#071a22] p-10 text-white lg:flex xl:p-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(20,184,166,0.28),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(16,185,129,0.18),transparent_45%)]" />
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />

        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-lg shadow-teal-950/40">
            <Landmark className="size-5" />
          </span>
          <div className="leading-tight">
            <p className="text-lg font-semibold tracking-tight">NexLedger</p>
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-teal-200/70">
              Multi-Entity ERP &amp; Workforce
            </p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/25 bg-teal-400/10 px-3 py-1 text-[11px] font-medium text-teal-200">
            <BadgeCheck className="size-3.5" /> Built for UAE project businesses
          </span>
          <h1 className="mt-5 text-[34px] font-semibold leading-[1.12] tracking-tight xl:text-[40px]">
            One ledger. Every entity.
            <span className="block bg-gradient-to-r from-teal-300 to-emerald-200 bg-clip-text text-transparent">
              Every field team.
            </span>
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-slate-300/90">
            Replace fragmented spreadsheets and WhatsApp approvals with real-time double-entry accounting that updates
            itself the moment a field expense is approved.
          </p>

          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-teal-300 ring-1 ring-white/10">
                  <f.icon className="size-[18px]" />
                </span>
                <div>
                  <p className="text-sm font-medium text-white">{f.title}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-slate-400">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative grid grid-cols-3 gap-3">
          {[
            { k: 'Dr = Cr', v: 'Enforced in DB' },
            { k: '5%', v: 'UAE VAT return' },
            { k: '6', v: 'Standard accounts' },
          ].map((s) => (
            <div key={s.k} className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-sm">
              <p className="text-base font-semibold text-white">{s.k}</p>
              <p className="text-[11px] text-slate-400">{s.v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Auth panel */}
      <section className="relative flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="absolute right-5 top-5 flex items-center gap-2">
          {DEMO_MODE ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800">
              <FlaskConical className="size-3.5" /> Demo Sandbox Mode
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-500" /> Supabase connected
            </span>
          )}
        </div>

        <div className="w-full max-w-[430px]">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-900/20">
              <Landmark className="size-5" />
            </span>
            <div className="leading-tight">
              <p className="text-lg font-semibold tracking-tight">NexLedger</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Finance &amp; Workforce ERP
              </p>
            </div>
          </div>

          <h2 className="text-[26px] font-semibold tracking-tight text-foreground">
            {DEMO_MODE ? 'Start with a clean sandbox' : mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {DEMO_MODE
              ? 'An empty browser workspace — nothing is pre-seeded. Step in, create your first entity, and explore every feature. No sign-up, no backend needed.'
              : mode === 'signin'
                ? 'Sign in with your NexLedger account to access your entities.'
                : 'Create an account, then set up your first entity in seconds.'}
          </p>

          {DEMO_MODE && (
            <div className="mt-6 space-y-2.5">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.userId}
                  type="button"
                  disabled={Boolean(personaBusy)}
                  onClick={() => void handlePersona(a.userId, a.name)}
                  className={cn(
                    'group flex w-full cursor-pointer items-center gap-3.5 rounded-xl border border-border bg-card p-3.5 text-left shadow-xs transition-all hover:border-teal-300 hover:shadow-md hover:shadow-teal-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60',
                  )}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold text-teal-700 ring-1 ring-teal-600/10">
                    {a.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{a.name}</span>
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                        {a.roleLabel}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{a.tagline}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground/80">
                      <Building2 className="mr-1 inline size-3" />
                      {a.entityName} · {a.email}
                    </span>
                  </span>
                  {personaBusy === a.userId ? (
                    <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                  ) : (
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  )}
                </button>
              ))}
              <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground">
                Your sandbox lives only in this browser (<code className="rounded bg-muted px-1">localStorage</code>). All
                dummy data belongs in Supabase — see <code className="rounded bg-muted px-1">SUPABASE_LEARN.md</code>. Wipe
                the sandbox any time from the top bar or Settings.
              </p>
            </div>
          )}

          <div className={cn('mt-7', DEMO_MODE && 'border-t border-dashed border-border pt-6')}>
            {!DEMO_MODE && (
              <div className="mb-5 inline-flex rounded-xl bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className={cn(
                    'cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-all',
                    mode === 'signin' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={cn(
                    'cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-all',
                    mode === 'signup' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Create account
                </button>
              </div>
            )}

            {mode === 'signin' && (
              <form onSubmit={signInForm.handleSubmit(onSignIn)} className="space-y-4">
                {DEMO_MODE && (
                  <p className="text-xs font-medium text-muted-foreground">
                    Or sign in with the demo email{' '}
                    <code className="rounded bg-muted px-1 font-mono text-[11px]">demo@nexledger.demo</code>{' '}
                    <span className="font-normal">(any password works)</span>
                  </p>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder={DEMO_MODE ? 'demo@nexledger.demo' : 'you@company.com'}
                      className="h-10 pl-9"
                      {...signInForm.register('email')}
                    />
                  </div>
                  {signInForm.formState.errors.email && (
                    <p className="text-xs text-destructive">{signInForm.formState.errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="h-10 pl-9"
                      {...signInForm.register('password')}
                    />
                  </div>
                  {signInForm.formState.errors.password && (
                    <p className="text-xs text-destructive">{signInForm.formState.errors.password.message}</p>
                  )}
                </div>
                <Button type="submit" size="lg" className="h-10 w-full" disabled={submitting}>
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                  {DEMO_MODE ? 'Continue to sandbox' : 'Sign in'}
                </Button>
              </form>
            )}

            {mode === 'signup' && !DEMO_MODE && (
              <form onSubmit={signUpForm.handleSubmit(onSignUp)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="full_name">Full name</Label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="full_name"
                      placeholder="Aisha Khan"
                      className="h-10 pl-9"
                      {...signUpForm.register('full_name')}
                    />
                  </div>
                  {signUpForm.formState.errors.full_name && (
                    <p className="text-xs text-destructive">{signUpForm.formState.errors.full_name.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">Work email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="you@company.com"
                      className="h-10 pl-9"
                      {...signUpForm.register('email')}
                    />
                  </div>
                  {signUpForm.formState.errors.email && (
                    <p className="text-xs text-destructive">{signUpForm.formState.errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="signup-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      className="h-10 pl-9"
                      {...signUpForm.register('password')}
                    />
                  </div>
                  {signUpForm.formState.errors.password && (
                    <p className="text-xs text-destructive">{signUpForm.formState.errors.password.message}</p>
                  )}
                </div>
                <Button type="submit" size="lg" className="h-10 w-full" disabled={submitting}>
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                  Create account
                </Button>
              </form>
            )}
          </div>

          {DEMO_MODE && (
            <div className="mt-6 rounded-xl border border-border bg-card/70 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Connecting Supabase?</span> Add{' '}
              <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="rounded bg-muted px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
              <code className="rounded bg-muted px-1 py-0.5">apps/web/.env.local</code> to switch to the live Postgres
              backend with real auth, RLS, RPCs, storage and realtime.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
