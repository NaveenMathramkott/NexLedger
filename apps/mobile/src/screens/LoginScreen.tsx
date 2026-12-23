import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from "@nexledger/shared";
import { BrandMark } from "../components/TopBar";
import { useApp } from "../context/AppContext";
import { useToast } from "../context/ToastContext";
import { api } from "../lib/api";
import { colors, radius, shadow, spacing } from "../theme";

type Mode = "signin" | "signup";
type FieldErrors = Partial<Record<"full_name" | "email" | "password", string>>;

function errorsFromIssues(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "") as keyof FieldErrors;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export function LoginScreen() {
  const { refreshAuth } = useApp();
  const qc = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setErrors({});
  };

  const submit = async () => {
    if (submitting) return;
    setErrors({});

    let payload: (LoginInput | SignUpInput) | null = null;
    if (mode === "signin") {
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setErrors(errorsFromIssues(parsed.error.issues));
        return;
      }
      payload = parsed.data;
    } else {
      const parsed = signUpSchema.safeParse({
        full_name: fullName,
        email,
        password,
      });
      if (!parsed.success) {
        setErrors(errorsFromIssues(parsed.error.issues));
        return;
      }
      payload = parsed.data;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const values = payload as LoginInput;
        await api.signIn(values.email, values.password);
        qc.clear();
        await refreshAuth();
        toast.success("Welcome back", "Signed in to NexLedger.");
      } else {
        const values = payload as SignUpInput;
        const result = await api.signUp(values);
        if (result.needsEmailConfirmation) {
          toast.success(
            "Check your inbox",
            "Confirm your email address, then sign in.",
          );
          setMode("signin");
          setPassword("");
        } else {
          qc.clear();
          await refreshAuth();
          toast.success("Account created", "Let’s set up your first entity.");
        }
      }
    } catch (err) {
      toast.error(
        mode === "signin" ? "Unable to sign in" : "Unable to create account",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient
        colors={["#071a22", "#0a2a32", "#0d3b3b"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          { top: -70, right: -90, backgroundColor: "rgba(20,184,166,0.22)" },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          { bottom: 80, left: -110, backgroundColor: "rgba(16,185,129,0.16)" },
        ]}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
            {/* Brand hero */}
            <View style={styles.hero}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 11,
                  }}
                >
                  <BrandMark size={40} />
                  <View>
                    <Text style={styles.brandName}>NexLedger</Text>
                    <Text style={styles.brandTag}>
                      MULTI-ENTITY ERP & WORKFORCE
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.heroCopy}>
                <View style={styles.heroPill}>
                  <Feather name="award" size={12} color="#99f6e4" />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "600",
                      color: "#ccfbf1",
                    }}
                  >
                    Built for UAE project businesses
                  </Text>
                </View>
                <Text style={styles.heroTitle}>One ledger. Every entity.</Text>
                <Text style={styles.heroTitleAccent}>Every field team.</Text>
                <Text style={styles.heroText}>
                  Real-time double-entry accounting that updates itself the
                  moment a field expense is approved.
                </Text>
              </View>
            </View>

            {/* Auth card */}
            <View style={styles.card}>
              <View style={styles.modeSwitch}>
                {(["signin", "signup"] as Mode[]).map((m) => {
                  const active = mode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => switchMode(m)}
                      style={[
                        styles.modeBtn,
                        active && {
                          backgroundColor: colors.surface,
                          ...(shadow.card as object),
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          active && { color: colors.ink },
                        ]}
                      >
                        {m === "signin" ? "Sign in" : "Create account"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.formTitle}>
                {mode === "signin" ? "Welcome back" : "Create your account"}
              </Text>
              <Text style={styles.formSub}>
                {mode === "signin"
                  ? "Sign in to access your entities, approvals and field workspace."
                  : "Create an account, then set up your first entity in seconds."}
              </Text>

              {mode === "signup" ? (
                <View style={{ marginTop: spacing.lg }}>
                  <AuthInput
                    icon="user"
                    placeholder="Full name"
                    value={fullName}
                    onChangeText={(v) => {
                      setFullName(v);
                      if (errors.full_name)
                        setErrors((e) => ({ ...e, full_name: undefined }));
                    }}
                    autoCapitalize="words"
                    autoComplete="name"
                    error={errors.full_name}
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                  />
                </View>
              ) : null}

              <View
                style={{
                  marginTop: mode === "signup" ? spacing.md : spacing.lg,
                }}
              >
                <AuthInput
                  ref={emailRef}
                  icon="mail"
                  placeholder="Work email"
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    if (errors.email)
                      setErrors((e) => ({ ...e, email: undefined }));
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  autoComplete="email"
                  error={errors.email}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>

              <View style={{ marginTop: spacing.md }}>
                <AuthInput
                  ref={passwordRef}
                  icon="lock"
                  placeholder={
                    mode === "signin"
                      ? "Password"
                      : "Password (min. 8 characters)"
                  }
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (errors.password)
                      setErrors((e) => ({ ...e, password: undefined }));
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  error={errors.password}
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                  right={
                    <Pressable
                      onPress={() => setShowPassword((s) => !s)}
                      hitSlop={10}
                    >
                      <Feather
                        name={showPassword ? "eye-off" : "eye"}
                        size={17}
                        color={colors.muted}
                      />
                    </Pressable>
                  }
                />
              </View>

              <Pressable
                onPress={() => void submit()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.submitBtn,
                  { opacity: submitting ? 0.75 : pressed ? 0.9 : 1 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Text style={styles.submitText}>
                      {mode === "signin"
                        ? "Sign in to workspace"
                        : "Create my account"}
                    </Text>
                    <Feather name="arrow-right" size={17} color="#ffffff" />
                  </>
                )}
              </Pressable>

              <Pressable
                onPress={() =>
                  switchMode(mode === "signin" ? "signup" : "signin")
                }
                style={{ marginTop: 14, alignSelf: "center" }}
              >
                <Text style={{ fontSize: 12.5, color: colors.muted }}>
                  {mode === "signin"
                    ? "New to NexLedger? "
                    : "Already have an account? "}
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    {mode === "signin" ? "Create an account" : "Sign in"}
                  </Text>
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const AuthInput = React.forwardRef<
  React.ComponentRef<typeof TextInput>,
  React.ComponentProps<typeof TextInput> & {
    icon: keyof typeof Feather.glyphMap;
    error?: string;
    right?: React.ReactNode;
  }
>(function AuthInput(
  { icon, error, right, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View
        style={[
          styles.inputWrap,
          focused && {
            borderColor: colors.primaryBright,
            backgroundColor: "#ffffff",
          },
          error ? { borderColor: colors.danger } : null,
        ]}
      >
        <Feather
          name={icon}
          size={16}
          color={focused ? colors.primary : colors.muted}
        />
        <TextInput
          ref={ref}
          placeholderTextColor={colors.faint}
          selectionColor={colors.primary}
          style={[styles.input, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text
          style={{
            marginTop: 5,
            marginLeft: 2,
            fontSize: 11.5,
            color: colors.dangerText,
            fontWeight: "500",
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  glow: { position: "absolute", width: 260, height: 260, borderRadius: 130 },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  brandName: {
    fontSize: 19,
    fontWeight: "700",
    color: "#ffffff",
    letterSpacing: -0.3,
  },
  brandTag: {
    fontSize: 8.2,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: "#99f6e4",
    marginTop: 2,
  },
  envBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  heroCopy: { marginTop: spacing.xxl },
  heroPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: "rgba(45,212,191,0.12)",
    borderWidth: 1,
    borderColor: "rgba(94,234,212,0.22)",
    marginBottom: spacing.md,
  },
  heroTitle: {
    fontSize: 31,
    fontWeight: "700",
    color: "#ffffff",
    letterSpacing: -0.9,
    lineHeight: 37,
  },
  heroTitleAccent: {
    fontSize: 31,
    fontWeight: "700",
    color: "#5eead4",
    letterSpacing: -0.9,
    lineHeight: 37,
  },
  heroText: {
    marginTop: 10,
    fontSize: 13.5,
    lineHeight: 20,
    color: "#b6c6d1",
    maxWidth: 420,
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    flex: 1,
    minHeight: 430,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: colors.slateSoft,
    borderRadius: radius.lg,
    padding: 4,
    marginBottom: spacing.xl,
  },
  modeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modeText: { fontSize: 13, fontWeight: "600", color: colors.muted },
  formTitle: {
    fontSize: 23,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  formSub: { marginTop: 4, fontSize: 13, lineHeight: 19, color: colors.muted },
  warnBox: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSoft,
    padding: 12,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 50,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 14.5, color: colors.ink, paddingVertical: 12 },
  submitBtn: {
    marginTop: spacing.xl,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...(shadow.card as object),
  },
  submitText: { fontSize: 15, fontWeight: "700", color: "#ffffff" },

  featureRow: { flexDirection: "row", alignItems: "flex-start", gap: 11 },
  featureIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
});
