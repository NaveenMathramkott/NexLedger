import { Platform } from 'react-native';

/**
 * NexLedger design tokens — mirrors apps/web/src/app/globals.css so the mobile
 * app feels like the same product: deep teal primary, dark navy hero surfaces,
 * soft slate canvas, crisp white cards and rounded geometry.
 */
export const colors = {
  bg: '#f4f6f8',
  surface: '#ffffff',
  surfaceMuted: '#f8fafc',
  ink: '#0f1b2d',
  inkSoft: '#334155',
  muted: '#64748b',
  faint: '#94a3b8',
  border: '#e3e8ef',
  borderSoft: '#edf1f5',

  primary: '#0f766e',
  primaryDark: '#0b5f59',
  primarySoft: '#ecfdf5',
  primarySoftBorder: '#a7f3d0',
  primaryBright: '#14b8a6',
  teal300: '#5eead4',
  teal200: '#99f6e4',

  navy: '#0a1c26',
  navyMid: '#0d2b32',
  navyTeal: '#0f4c46',
  navyBorder: '#1b3644',

  success: '#059669',
  successSoft: '#ecfdf5',
  successText: '#047857',
  successBorder: '#a7f3d0',

  warning: '#d97706',
  warningSoft: '#fffbeb',
  warningText: '#b45309',
  warningBorder: '#fde68a',

  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  dangerText: '#b91c1c',
  dangerBorder: '#fecaca',

  info: '#0284c7',
  infoSoft: '#f0f9ff',
  infoText: '#0369a1',
  infoBorder: '#bae6fd',

  indigo: '#4f46e5',
  indigoSoft: '#eef2ff',
  indigoText: '#4338ca',
  indigoBorder: '#c7d2fe',

  purple: '#7c3aed',
  purpleSoft: '#f5f3ff',
  purpleText: '#6d28d9',
  purpleBorder: '#ddd6fe',

  slateSoft: '#f1f5f9',
  slateText: '#475569',
  slateBorder: '#e2e8f0',

  chart1: '#0d9488',
  chart2: '#f59e0b',
  chart3: '#6366f1',
  chart4: '#f43f5e',
  chart5: '#0ea5e9',
  chart6: '#8b5cf6',

  white: '#ffffff',
  overlay: 'rgba(10, 28, 38, 0.45)',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 26,
  full: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const font = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const;

export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#0f1b2d',
      shadowOpacity: 0.05,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 2 },
    default: { boxShadow: '0 6px 18px rgba(15, 27, 45, 0.06)' } as object,
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#0a1c26',
      shadowOpacity: 0.18,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 8 },
    default: { boxShadow: '0 12px 28px rgba(10, 28, 38, 0.16)' } as object,
  }),
} as const;

export const overline = {
  fontSize: 10.5,
  fontWeight: font.bold,
  letterSpacing: 1.1,
  textTransform: 'uppercase' as const,
  color: colors.muted,
};

/** Tone map used by StatCard, Badge and compact tiles. */
export const tones = {
  teal: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoftBorder },
  emerald: { bg: colors.successSoft, fg: colors.successText, border: colors.successBorder },
  amber: { bg: colors.warningSoft, fg: colors.warningText, border: colors.warningBorder },
  sky: { bg: colors.infoSoft, fg: colors.infoText, border: colors.infoBorder },
  indigo: { bg: colors.indigoSoft, fg: colors.indigoText, border: colors.indigoBorder },
  violet: { bg: colors.purpleSoft, fg: colors.purpleText, border: colors.purpleBorder },
  rose: { bg: colors.dangerSoft, fg: colors.dangerText, border: colors.dangerBorder },
  slate: { bg: colors.slateSoft, fg: colors.slateText, border: colors.slateBorder },
} as const;

export type Tone = keyof typeof tones;
