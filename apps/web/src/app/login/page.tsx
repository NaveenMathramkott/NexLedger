"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from "@nexledger/shared";
import { api } from "@/lib/api";
import { hasSupabaseEnv } from "@/lib/supabase/client";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FEATURES = [
  {
    icon: BookOpenCheck,
    title: "Double-entry engine, enforced in Postgres",
    text: "Every journal must balance; approved expense claims auto-post Dr Expense + Dr Input VAT / Cr Staff Payable.",
  },
  {
    icon: ReceiptText,
    title: "Approval command center",
    text: "Submitted field claims land instantly with receipt previews and a live preview of the ledger impact.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-entity RBAC & audit trail",
    text: "Strict row-level isolation per entity and role, with an immutable JSONB audit log for every mutation.",
  },
  {
    icon: Zap,
    title: "Real-time statements & UAE 5% VAT",
    text: "Trial balance, P&L, balance sheet and VAT return summaries recalculate the moment entries post.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { auth, loading, refreshAuth } = useApp();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [submitting, setSubmitting] = useState(false);
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);

  const signInForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const signUpForm = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { full_name: "", email: "", password: "" },
  });

  useEffect(() => {
    if (!loading && auth) router.replace("/dashboard");
  }, [auth, loading, router]);

  const afterAuth = () => {
    router.replace("/dashboard");
  };

  const onSignIn = async (values: LoginInput) => {
    setSubmitting(true);
    try {
      await api.signIn(values.email, values.password);
      await refreshAuth();
      toast.success("Welcome back");
      afterAuth();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  };

  const onSignUp = async (values: SignUpInput) => {
    setSubmitting(true);
    try {
      await api.signUp(values);
      await refreshAuth();
      toast.success("Account created");
      afterAuth();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to create account",
      );
    } finally {
      setSubmitting(false);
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
            Replace fragmented spreadsheets and WhatsApp approvals with
            real-time double-entry accounting that updates itself the moment a
            field expense is approved.
          </p>

          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-teal-300 ring-1 ring-white/10">
                  <f.icon className="size-[18px]" />
                </span>
                <div>
                  <p className="text-sm font-medium text-white">{f.title}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-slate-400">
                    {f.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative grid grid-cols-3 gap-3">
          {[
            { k: "Dr = Cr", v: "Enforced in DB" },
            { k: "5%", v: "UAE VAT return" },
            { k: "6", v: "Standard accounts" },
          ].map((s) => (
            <div
              key={s.k}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-sm"
            >
              <p className="text-base font-semibold text-white">{s.k}</p>
              <p className="text-[11px] text-slate-400">{s.v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Auth panel */}
      <section className="relative flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="absolute right-5 top-5 flex items-center gap-2">
          {hasSupabaseEnv ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-500" /> Supabase
              connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700">
              <TriangleAlert className="size-3.5" /> Supabase not configured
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
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {mode === "signin"
              ? "Sign in with your NexLedger account to access your entities."
              : "Create an account, then set up your first entity in seconds."}
          </p>

          {!hasSupabaseEnv && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] leading-relaxed text-rose-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <TriangleAlert className="size-3.5" /> Backend not configured
              </p>
              <p className="mt-1">
                Add{" "}
                <code className="rounded bg-white/60 px-1">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and{" "}
                <code className="rounded bg-white/60 px-1">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                (or{" "}
                <code className="rounded bg-white/60 px-1">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>
                ) to{" "}
                <code className="rounded bg-white/60 px-1">
                  apps/web/.env.local
                </code>
                , then restart the dev server. Follow{" "}
                <code className="rounded bg-white/60 px-1">
                  SUPABASE_LEARN.md
                </code>{" "}
                to create the schema and data.
              </p>
            </div>
          )}

          <div className="mt-7">
            <div className="mb-5 inline-flex rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setMode("signin")}
                className={cn(
                  "cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-all",
                  mode === "signin"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={cn(
                  "cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-all",
                  mode === "signup"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Create account
              </button>
            </div>

            {mode === "signin" && (
              <form
                onSubmit={signInForm.handleSubmit(onSignIn)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      className="h-10 pl-9"
                      {...signInForm.register("email")}
                    />
                  </div>
                  {signInForm.formState.errors.email && (
                    <p className="text-xs text-destructive">
                      {signInForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showSignInPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="h-10 pl-9 pr-10"
                      {...signInForm.register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPassword((v) => !v)}
                      aria-label={showSignInPassword ? "Hide password" : "Show password"}
                      aria-pressed={showSignInPassword}
                      title={showSignInPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showSignInPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                  {signInForm.formState.errors.password && (
                    <p className="text-xs text-destructive">
                      {signInForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full"
                  disabled={submitting}
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  Sign in
                </Button>
              </form>
            )}

            {mode === "signup" && (
              <form
                onSubmit={signUpForm.handleSubmit(onSignUp)}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="full_name">Full name</Label>
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="full_name"
                      placeholder="Aisha Khan"
                      className="h-10 pl-9"
                      {...signUpForm.register("full_name")}
                    />
                  </div>
                  {signUpForm.formState.errors.full_name && (
                    <p className="text-xs text-destructive">
                      {signUpForm.formState.errors.full_name.message}
                    </p>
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
                      {...signUpForm.register("email")}
                    />
                  </div>
                  {signUpForm.formState.errors.email && (
                    <p className="text-xs text-destructive">
                      {signUpForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="signup-password"
                      type={showSignUpPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      className="h-10 pl-9 pr-10"
                      {...signUpForm.register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((v) => !v)}
                      aria-label={showSignUpPassword ? "Hide password" : "Show password"}
                      aria-pressed={showSignUpPassword}
                      title={showSignUpPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                  {signUpForm.formState.errors.password && (
                    <p className="text-xs text-destructive">
                      {signUpForm.formState.errors.password.message}
                    </p>
                  )}
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full"
                  disabled={submitting}
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  Create account
                </Button>
              </form>
            )}
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
            Your session is issued by Supabase Auth. Permissions and row
            visibility are enforced by Postgres RLS for the signed-in user.
          </p>
        </div>
      </section>
    </div>
  );
}
