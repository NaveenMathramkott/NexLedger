import { Feather } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ROLE_LABELS, type ClaimStatus, type EntityRole, type JournalStatus, type ShiftStatus } from '@nexledger/shared';
import { colors, font, overline, radius, shadow, spacing, tones, type Tone } from '../theme';

export type IconName = keyof typeof Feather.glyphMap;

/* --------------------------------- Layout --------------------------------- */

export function Screen({
  children,
  scroll = true,
  refreshControl,
  contentStyle,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<React.ComponentProps<typeof RefreshControl>>;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView edges={['top']} style={[styles.safe, style]}>
      {scroll ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.scrollContent, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function AppBar({
  title,
  subtitle,
  onBack,
  right,
  large,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  large?: boolean;
}) {
  return (
    <View style={styles.appBar}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={10} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}>
          <Feather name="arrow-left" size={19} color={colors.ink} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        {subtitle ? <Text style={overline}>{subtitle}</Text> : null}
        <Text numberOfLines={1} style={[styles.appBarTitle, large && { fontSize: 23 }]}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function PageHeading({
  overline: eyebrow,
  title,
  description,
  right,
  style,
}: {
  overline?: string;
  title: string;
  description?: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ marginBottom: spacing.lg }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text style={[overline, { color: colors.primary, marginBottom: 4 }]}>{eyebrow}</Text> : null}
          <Text style={styles.pageTitle}>{title}</Text>
          {description ? <Text style={styles.pageDesc}>{description}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return <View style={[styles.card, padded && { padding: spacing.lg }, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  subtitle,
  right,
  icon,
  style,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }, style]}>
      {icon ? (
        <View style={styles.sectionIcon}>
          <Feather name={icon} size={15} color={colors.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/* --------------------------------- Buttons -------------------------------- */

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'success' | 'danger' | 'dark' | 'soft';
type ButtonSize = 'sm' | 'md' | 'lg';

const BTN_BG: Record<ButtonVariant, string> = {
  primary: colors.primary,
  outline: colors.surface,
  ghost: 'transparent',
  success: colors.success,
  danger: colors.danger,
  dark: colors.navy,
  soft: colors.primarySoft,
};

const BTN_FG: Record<ButtonVariant, string> = {
  primary: '#ffffff',
  outline: colors.ink,
  ghost: colors.inkSoft,
  success: '#ffffff',
  danger: '#ffffff',
  dark: '#ffffff',
  soft: colors.primary,
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  fullWidth,
  style,
  textStyle,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const isDisabled = disabled || loading;
  const height = size === 'sm' ? 36 : size === 'lg' ? 52 : 44;
  const fontSize = size === 'sm' ? 12.5 : size === 'lg' ? 15 : 13.5;
  const fg = BTN_FG[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btn,
        {
          height,
          backgroundColor: BTN_BG[variant],
          borderColor: variant === 'outline' ? colors.border : variant === 'soft' ? colors.primarySoftBorder : 'transparent',
          borderWidth: variant === 'outline' || variant === 'soft' ? 1 : 0,
          paddingHorizontal: size === 'sm' ? 12 : size === 'lg' ? 20 : 16,
          opacity: isDisabled ? 0.5 : pressed ? 0.86 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Feather name={icon} size={size === 'sm' ? 14 : 16} color={fg} />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          { color: fg, fontSize, fontWeight: '700', letterSpacing: 0.1, flexShrink: 1 },
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  tone = 'light',
  size = 40,
  color,
  disabled,
  style,
}: {
  icon: IconName;
  onPress?: () => void;
  tone?: 'light' | 'dark' | 'teal' | 'danger';
  size?: number;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg =
    tone === 'dark' ? 'rgba(255,255,255,0.1)' : tone === 'teal' ? colors.primarySoft : tone === 'danger' ? colors.dangerSoft : colors.surface;
  const fg =
    color ?? (tone === 'dark' ? '#ffffff' : tone === 'teal' ? colors.primary : tone === 'danger' ? colors.danger : colors.inkSoft);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2.6,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: tone === 'light' ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <Feather name={icon} size={size * 0.45} color={fg} />
    </Pressable>
  );
}

/* --------------------------------- Badges --------------------------------- */

export function Badge({
  label,
  tone = 'slate',
  icon,
  size = 'md',
  style,
}: {
  label: string;
  tone?: Tone;
  icon?: IconName;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: t.bg,
          borderColor: t.border,
          paddingVertical: size === 'sm' ? 2 : 4,
          paddingHorizontal: size === 'sm' ? 7 : 9,
        },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={size === 'sm' ? 10 : 11} color={t.fg} /> : null}
      <Text style={{ fontSize: size === 'sm' ? 10 : 11, fontWeight: '700', color: t.fg, letterSpacing: 0.1 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export const CLAIM_STATUS_META: Record<ClaimStatus, { label: string; tone: Tone; icon: IconName }> = {
  draft: { label: 'Draft', tone: 'slate', icon: 'file-text' },
  submitted: { label: 'Pending approval', tone: 'amber', icon: 'clock' },
  approved: { label: 'Approved', tone: 'emerald', icon: 'check-circle' },
  rejected: { label: 'Rejected', tone: 'rose', icon: 'x-circle' },
  paid: { label: 'Paid', tone: 'sky', icon: 'check' },
};

export function ClaimStatusBadge({ status, size = 'md' }: { status: ClaimStatus; size?: 'sm' | 'md' }) {
  const meta = CLAIM_STATUS_META[status];
  return <Badge label={meta.label} tone={meta.tone} icon={meta.icon} size={size} />;
}

export const SHIFT_STATUS_META: Record<ShiftStatus, { label: string; tone: Tone; icon: IconName }> = {
  scheduled: { label: 'Scheduled', tone: 'slate', icon: 'calendar' },
  checked_in: { label: 'Checked in', tone: 'amber', icon: 'map-pin' },
  completed: { label: 'Completed', tone: 'emerald', icon: 'check-circle' },
  cancelled: { label: 'Cancelled', tone: 'rose', icon: 'x-circle' },
};

export function ShiftStatusBadge({ status, size = 'md' }: { status: ShiftStatus; size?: 'sm' | 'md' }) {
  const meta = SHIFT_STATUS_META[status];
  return <Badge label={meta.label} tone={meta.tone} icon={meta.icon} size={size} />;
}

export const JOURNAL_STATUS_META: Record<JournalStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'slate' },
  posted: { label: 'Posted', tone: 'emerald' },
  void: { label: 'Void', tone: 'rose' },
};

export function JournalStatusBadge({ status, size = 'md' }: { status: JournalStatus; size?: 'sm' | 'md' }) {
  const meta = JOURNAL_STATUS_META[status];
  return <Badge label={meta.label} tone={meta.tone} size={size} />;
}

const ROLE_TONE: Record<EntityRole, Tone> = {
  owner: 'violet',
  finance_admin: 'teal',
  project_manager: 'sky',
  field_staff: 'slate',
};

export function RoleBadge({ role, size = 'md' }: { role: EntityRole; size?: 'sm' | 'md' }) {
  return <Badge label={ROLE_LABELS[role]} tone={ROLE_TONE[role]} icon="shield" size={size} />;
}

/* --------------------------------- Avatars -------------------------------- */

function initialsOf(name?: string | null) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({ name, size = 36, dark }: { name?: string | null; size?: number; dark?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: dark ? 'rgba(255,255,255,0.14)' : '#d7f3ef',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: dark ? '#ccfbf1' : colors.primaryDark, fontWeight: '700', fontSize: size * 0.36 }}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}

/* ---------------------------------- Stats --------------------------------- */

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'teal',
  loading,
  style,
  onPress,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: IconName;
  tone?: Tone;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const t = tones[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.statCard, shadow.card, style, pressed && onPress ? { opacity: 0.85 } : null]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.statIcon, { backgroundColor: t.bg }]}>
          <Feather name={icon} size={14} color={t.fg} />
        </View>
      </View>
      {loading ? (
        <Skeleton height={24} width="70%" style={{ marginTop: 8 }} />
      ) : (
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
          {value}
        </Text>
      )}
      {hint && !loading ? (
        <Text style={styles.statHint} numberOfLines={2}>
          {hint}
        </Text>
      ) : loading ? (
        <Skeleton height={10} width="85%" style={{ marginTop: 8 }} />
      ) : null}
    </Pressable>
  );
}

/* ---------------------------------- Inputs -------------------------------- */

export function Field({
  label,
  error,
  hint,
  required,
  children,
  style,
}: {
  label?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? (
        <Text style={styles.fieldLabel}>
          {label}
          {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
        </Text>
      ) : null}
      {children}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps & { invalid?: boolean }>(function Input(
  { style, invalid, onFocus, onBlur, multiline, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={colors.faint}
      selectionColor={colors.primary}
      multiline={multiline}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        styles.input,
        multiline && { height: undefined, minHeight: 88, textAlignVertical: 'top', paddingTop: 12 },
        focused && { borderColor: colors.primaryBright, backgroundColor: '#ffffff' },
        invalid && { borderColor: colors.danger },
        style,
      ]}
      {...rest}
    />
  );
});

/* --------------------------------- Misc UI -------------------------------- */

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.borderSoft }, style]} />;
}

export function Skeleton({
  height = 16,
  width = '100%',
  radius: r = 8,
  style,
}: {
  height?: number;
  width?: number | `${number}%`;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ height, width, borderRadius: r, backgroundColor: '#e6ebf1', opacity }, style]} />;
}

export function ProgressBar({ pct, tone = 'teal', height = 8 }: { pct: number; tone?: Tone; height?: number }) {
  const fill = tones[tone].fg;
  const clamped = Math.max(2, Math.min(100, pct));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: '#e8edf3', overflow: 'hidden' }}>
      <View style={{ width: `${clamped}%`, height: '100%', borderRadius: height / 2, backgroundColor: fill }} />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: Array<{ label: string; value: T; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[{ gap: 6, paddingRight: spacing.lg }, style]}
      style={{ marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, marginBottom: spacing.md }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.segment,
              active ? { backgroundColor: colors.navy, borderColor: colors.navy } : null,
              pressed && !active ? { backgroundColor: colors.slateSoft } : null,
            ]}
          >
            <Text style={[styles.segmentText, active && { color: '#ffffff' }]}>{opt.label}</Text>
            {typeof opt.count === 'number' ? (
              <View
                style={[
                  styles.segmentCount,
                  { backgroundColor: active ? 'rgba(255,255,255,0.18)' : colors.slateSoft },
                ]}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: active ? '#99f6e4' : colors.muted }}>
                  {opt.count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  actionLabel,
  onAction,
  tone = 'teal',
}: {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: Tone;
}) {
  const t = tones[tone];
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.bg }]}>
        <Feather name={icon} size={22} color={t.fg} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? <Text style={styles.emptyDesc}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} icon="plus" size="sm" style={{ marginTop: 14 }} />
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: tones.rose.bg }]}>
        <Feather name="wifi-off" size={22} color={tones.rose.fg} />
      </View>
      <Text style={styles.emptyTitle}>Something went wrong</Text>
      <Text style={styles.emptyDesc}>{message || 'We could not load this data. Check your connection and try again.'}</Text>
      {onRetry ? <Button title="Try again" onPress={onRetry} icon="refresh-cw" variant="outline" size="sm" style={{ marginTop: 14 }} /> : null}
    </View>
  );
}

export function NoAccess({ role, resource }: { role: EntityRole | null; resource: string }) {
  return (
    <View style={{ flex: 1, padding: spacing.lg, paddingTop: spacing.xxxl }}>
      <View style={[styles.empty, { marginTop: spacing.xl }]}>
        <View style={[styles.emptyIcon, { backgroundColor: tones.amber.bg }]}>
          <Feather name="lock" size={22} color={tones.amber.fg} />
        </View>
        <Text style={styles.emptyTitle}>Access restricted</Text>
        <Text style={styles.emptyDesc}>
          {role ? ROLE_LABELS[role] : 'Your role'} does not include permission to view {resource}. Ask an entity Owner or
          Finance Admin if you need access.
        </Text>
      </View>
    </View>
  );
}

export function InfoRow({
  icon,
  label,
  value,
  tone = 'slate',
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: Tone;
}) {
  const t = tones[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1, minWidth: 140 }}>
      <View style={{ width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <Feather name={icon} size={13} color={t.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '500' }}>{label}</Text>
        <Text style={{ marginTop: 1, fontSize: 13, color: colors.ink, fontWeight: '600' }}>{value}</Text>
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 36 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBarTitle: { fontSize: 19, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  pageTitle: { fontSize: 25, fontWeight: '700', color: colors.ink, letterSpacing: -0.6, lineHeight: 31 },
  pageDesc: { marginTop: 5, fontSize: 13, lineHeight: 19, color: colors.muted },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...(shadow.card as object),
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  sectionSubtitle: { marginTop: 2, fontSize: 11.5, color: colors.muted, lineHeight: 16 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: radius.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  statCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 140,
  },
  statIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  statLabel: { flex: 1, fontSize: 11.5, fontWeight: '600', color: colors.muted },
  statValue: { marginTop: 8, fontSize: 20, fontWeight: '700', color: colors.ink, letterSpacing: -0.5 },
  statHint: { marginTop: 5, fontSize: 10.8, lineHeight: 15, color: colors.muted },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.inkSoft },
  fieldError: { fontSize: 11.5, color: colors.dangerText, fontWeight: '500' },
  fieldHint: { fontSize: 11, color: colors.muted, lineHeight: 16 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.ink,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentText: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft },
  segmentCount: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 34,
    paddingHorizontal: 22,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  emptyIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptyDesc: { marginTop: 5, fontSize: 12.5, lineHeight: 18, color: colors.muted, textAlign: 'center', maxWidth: 300 },
});

export const text = StyleSheet.create({
  body: { fontSize: 13, lineHeight: 19, color: colors.inkSoft },
  muted: { fontSize: 12, lineHeight: 17, color: colors.muted },
  small: { fontSize: 11, lineHeight: 16, color: colors.muted },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 11.5 },
  strong: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  overline,
});

export { font };
