import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDate, toDateInput, todayInput } from '../lib/format';
import { colors, radius, spacing } from '../theme';
import { Field, type IconName } from './ui';

export interface PickerOption {
  label: string;
  value: string;
  hint?: string;
  icon?: IconName;
  tone?: 'teal' | 'amber' | 'rose' | 'sky' | 'indigo' | 'violet' | 'slate' | 'emerald';
}

function SheetShell({
  visible,
  title,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={sheetStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[sheetStyles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={sheetStyles.handle} />
          <View style={sheetStyles.header}>
            <Text style={sheetStyles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} style={sheetStyles.close}>
              <Feather name="x" size={17} color={colors.inkSoft} />
            </Pressable>
          </View>
          {children}
          {footer ? <View style={{ paddingTop: spacing.md }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export function PickerField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  error,
  hint,
  disabled,
  allowClear,
  clearLabel = 'None',
  required,
  sheetTitle,
  style,
}: {
  label?: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
  required?: boolean;
  sheetTitle?: string;
  style?: object;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <Field label={label} error={error} hint={hint} required={required} style={style}>
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        style={({ pressed }) => [
          sheetStyles.trigger,
          error ? { borderColor: colors.danger } : null,
          disabled && { opacity: 0.55 },
          pressed && !disabled && { borderColor: colors.primaryBright },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[{ flex: 1, fontSize: 14, color: selected ? colors.ink : colors.faint, fontWeight: selected ? '600' : '400' }]}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <Feather name="chevron-down" size={16} color={colors.muted} />
      </Pressable>

      <SheetShell visible={open} title={sheetTitle || label || placeholder} onClose={() => setOpen(false)}>
        <ScrollView style={{ maxHeight: 430 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {allowClear ? (
            <Pressable
              onPress={() => {
                onChange('');
                setOpen(false);
              }}
              style={({ pressed }) => [sheetStyles.option, pressed && { backgroundColor: colors.surfaceMuted }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[sheetStyles.optionLabel, { color: colors.muted }]}>{clearLabel}</Text>
              </View>
              {!value ? <Feather name="check" size={17} color={colors.primary} /> : null}
            </Pressable>
          ) : null}
          {options.length === 0 ? (
            <Text style={{ padding: 20, textAlign: 'center', color: colors.muted, fontSize: 13 }}>
              No options available yet.
            </Text>
          ) : (
            options.map((opt) => {
              const active = opt.value === value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    sheetStyles.option,
                    active && { backgroundColor: colors.primarySoft },
                    pressed && !active && { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  {opt.icon ? (
                    <View style={sheetStyles.optionIcon}>
                      <Feather name={opt.icon} size={14} color={active ? colors.primary : colors.muted} />
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={[sheetStyles.optionLabel, active && { color: colors.primaryDark }]}>{opt.label}</Text>
                    {opt.hint ? <Text style={sheetStyles.optionHint}>{opt.hint}</Text> : null}
                  </View>
                  {active ? <Feather name="check" size={17} color={colors.primary} /> : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </SheetShell>
    </Field>
  );
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDate(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export function DateField({
  label,
  value,
  onChange,
  error,
  hint,
  required,
  disabled,
  style,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  style?: object;
}) {
  const [open, setOpen] = useState(false);
  const initial = parseDate(value);
  const [cursor, setCursor] = useState({ year: initial.getFullYear(), month: initial.getMonth() });

  const todayStr = todayInput();
  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startPad = (first.getDay() + 6) % 7; // Monday-first grid
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const list: Array<{ day: number; dateStr: string } | null> = [];
    for (let i = 0; i < startPad; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      list.push({ day: d, dateStr: toDateInput(new Date(cursor.year, cursor.month, d)) });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [cursor]);

  const openPicker = () => {
    if (disabled) return;
    const d = parseDate(value);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  return (
    <Field label={label} error={error} hint={hint} required={required} style={style}>
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [
          sheetStyles.trigger,
          error ? { borderColor: colors.danger } : null,
          disabled && { opacity: 0.55 },
          pressed && !disabled && { borderColor: colors.primaryBright },
        ]}
      >
        <Feather name="calendar" size={15} color={colors.muted} />
        <Text style={{ flex: 1, fontSize: 14, color: value ? colors.ink : colors.faint, fontWeight: value ? '600' : '400' }}>
          {value ? formatDate(value) : 'Pick a date'}
        </Text>
        <Feather name="chevron-down" size={16} color={colors.muted} />
      </Pressable>

      <SheetShell visible={open} title={label || 'Pick a date'} onClose={() => setOpen(false)}>
        <View style={calStyles.monthRow}>
          <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} style={calStyles.navBtn}>
            <Feather name="chevron-left" size={18} color={colors.ink} />
          </Pressable>
          <Text style={calStyles.monthLabel}>
            {MONTHS[cursor.month]} {cursor.year}
          </Text>
          <Pressable onPress={() => shiftMonth(1)} hitSlop={8} style={calStyles.navBtn}>
            <Feather name="chevron-right" size={18} color={colors.ink} />
          </Pressable>
        </View>

        <View style={calStyles.weekRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={calStyles.weekday}>
              {w}
            </Text>
          ))}
        </View>

        <View style={calStyles.grid}>
          {cells.map((cell, idx) => {
            if (!cell) return <View key={`blank-${idx}`} style={calStyles.cell} />;
            const selected = cell.dateStr === value;
            const isToday = cell.dateStr === todayStr;
            return (
              <Pressable
                key={cell.dateStr}
                onPress={() => {
                  onChange(cell.dateStr);
                  setOpen(false);
                }}
                style={calStyles.cell}
              >
                <View
                  style={[
                    calStyles.day,
                    isToday && !selected && { borderWidth: 1.5, borderColor: colors.primaryBright },
                    selected && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={[calStyles.dayText, selected && { color: '#ffffff', fontWeight: '700' }]}>{cell.day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
          <Pressable
            onPress={() => {
              onChange(todayStr);
              setOpen(false);
            }}
            style={calStyles.quickBtn}
          >
            <Feather name="zap" size={13} color={colors.primary} />
            <Text style={calStyles.quickText}>Today</Text>
          </Pressable>
        </View>
      </SheetShell>
    </Field>
  );
}

const sheetStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    maxHeight: '88%',
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: -0.2, flex: 1 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trigger: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: radius.md,
  },
  optionIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: { fontSize: 14, fontWeight: '600', color: colors.ink },
  optionHint: { marginTop: 2, fontSize: 11.5, color: colors.muted },
});

const calStyles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 13.5, fontWeight: '500', color: colors.ink },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  quickText: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
});
