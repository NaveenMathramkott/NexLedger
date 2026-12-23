import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { formatMoney, monthLabel, type ProfitAndLossRow, type VatSummaryRow } from '@nexledger/shared';
import { monthLabelShort } from '../lib/format';
import { colors, radius, spacing } from '../theme';

function compactNumber(value: number): string {
  if (Math.abs(value) < 0.005) return '0';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

interface BarDatum {
  label: string;
  a: number;
  b: number;
}

/** Grouped vertical bar chart drawn with react-native-svg (no web chart lib). */
export function GroupedBarChart({
  data,
  colorA = colors.chart1,
  colorB = colors.chart2,
  legendA,
  legendB,
  height = 180,
  valueFormatter = compactNumber,
}: {
  data: BarDatum[];
  colorA?: string;
  colorB?: string;
  legendA: string;
  legendB: string;
  height?: number;
  valueFormatter?: (value: number) => string;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const padLeft = 38;
  const padRight = 6;
  const padTop = 10;
  const padBottom = 24;
  const plotW = Math.max(0, width - padLeft - padRight);
  const plotH = Math.max(0, height - padTop - padBottom);

  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const step = niceStep(max / 3);
  const top = Math.ceil(max / step) * step;
  const ticks = [0, step, step * 2, top].filter((v, i, arr) => arr.indexOf(v) === i);

  return (
    <View>
      <View style={styles.legendRow}>
        <LegendDot color={colorA} label={legendA} />
        <LegendDot color={colorB} label={legendB} />
      </View>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {ticks.map((t) => {
              const y = padTop + plotH - (t / top) * plotH;
              return (
                <G key={t}>
                  <Line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#e8edf3" strokeWidth={1} strokeDasharray={t === 0 ? undefined : '3 4'} />
                  <SvgText x={padLeft - 6} y={y + 3.5} fontSize={9.5} fill={colors.muted} textAnchor="end">
                    {valueFormatter(t)}
                  </SvgText>
                </G>
              );
            })}
            {data.map((d, i) => {
              const slot = plotW / data.length;
              const barW = Math.min(15, Math.max(5, slot * 0.26));
              const groupW = barW * 2 + 4;
              const x0 = padLeft + slot * i + (slot - groupW) / 2;
              const hA = (d.a / top) * plotH;
              const hB = (d.b / top) * plotH;
              return (
                <G key={`${d.label}-${i}`}>
                  <Rect x={x0} y={padTop + plotH - hA} width={barW} height={Math.max(hA, d.a > 0 ? 2 : 0)} rx={3.5} fill={colorA} />
                  <Rect x={x0 + barW + 4} y={padTop + plotH - hB} width={barW} height={Math.max(hB, d.b > 0 ? 2 : 0)} rx={3.5} fill={colorB} />
                  <SvgText
                    x={padLeft + slot * i + slot / 2}
                    y={height - 6}
                    fontSize={10}
                    fill={colors.muted}
                    textAnchor="middle"
                  >
                    {d.label}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  const frac = raw / base;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return nice * base;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '500' }}>{label}</Text>
    </View>
  );
}

export function RevenueExpenseChart({ rows, currency, height = 180 }: { rows: ProfitAndLossRow[]; currency: string; height?: number }) {
  const data = useMemo(() => {
    const months = Array.from(new Set(rows.map((r) => r.period_month)))
      .sort()
      .slice(-6);
    return months.map((m) => {
      const monthRows = rows.filter((r) => r.period_month === m);
      return {
        label: monthLabelShort(m),
        a: Math.round(monthRows.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0)),
        b: Math.round(monthRows.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0)),
      };
    });
  }, [rows]);

  if (data.length === 0) {
    return (
      <View style={{ height: 170, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 12, color: colors.muted }}>No posted revenue or expenses yet.</Text>
      </View>
    );
  }

  return (
    <GroupedBarChart
      data={data}
      legendA="Revenue"
      legendB="Expenses"
      height={height}
      valueFormatter={(v) => compactNumber(v)}
      colorA={colors.chart1}
      colorB={colors.chart2}
    />
  );
}

export function VatChart({ rows, height = 160 }: { rows: VatSummaryRow[]; height?: number }) {
  const data = useMemo(
    () =>
      [...rows]
        .sort((a, b) => a.vat_period.localeCompare(b.vat_period))
        .slice(-6)
        .map((r) => ({
          label: monthLabelShort(r.vat_period),
          a: Math.round(r.output_vat_payable),
          b: Math.round(r.input_vat_recoverable),
        })),
    [rows],
  );

  if (data.length === 0) {
    return (
      <View style={{ height: 130, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 12, color: colors.muted, textAlign: 'center', paddingHorizontal: 20 }}>
          No VAT activity posted yet. Approve a VAT-inclusive claim or post a client invoice.
        </Text>
      </View>
    );
  }

  return <GroupedBarChart data={data} legendA="Output VAT" legendB="Input VAT" colorA={colors.chart2} colorB={colors.chart1} height={height} />;
}

const DONUT_COLORS = [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5, colors.chart6];

export function ExpenseDonut({ rows, currency }: { rows: ProfitAndLossRow[]; currency: string }) {
  const data = useMemo(() => {
    const byAccount = new Map<string, number>();
    for (const r of rows) {
      if (r.category !== 'expense') continue;
      byAccount.set(r.account_name, (byAccount.get(r.account_name) ?? 0) + r.amount_base);
    }
    const sorted = [...byAccount.entries()]
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0.004)
      .sort((a, b) => b.value - a.value);
    if (sorted.length > 5) {
      const top = sorted.slice(0, 5);
      const rest = sorted.slice(5).reduce((s, d) => s + d.value, 0);
      return [...top, { name: 'Other', value: rest }];
    }
    return sorted;
  }, [rows]);

  const total = data.reduce((s, d) => s + d.value, 0);
  if (data.length === 0 || total <= 0) {
    return (
      <View style={{ height: 150, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 12, color: colors.muted }}>No expenses posted yet.</Text>
      </View>
    );
  }

  const size = 136;
  const stroke = 17;
  const radiusValue = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  let offset = 0;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={radiusValue} stroke="#edf1f5" strokeWidth={stroke} fill="none" />
            {data.map((d, i) => {
              const len = (d.value / total) * circumference;
              const dash = `${Math.max(len - 2.5, 0.5)} ${circumference - Math.max(len - 2.5, 0.5)}`;
              const el = (
                <Circle
                  key={d.name}
                  cx={size / 2}
                  cy={size / 2}
                  r={radiusValue}
                  stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                  strokeWidth={stroke}
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  fill="none"
                />
              );
              offset += len;
              return el;
            })}
          </G>
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <Text style={{ fontSize: 9.5, fontWeight: '700', color: colors.muted, letterSpacing: 0.6 }}>TOTAL</Text>
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.ink, marginTop: 1 }} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(total, currency, { compact: true })}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 9 }}>
        {data.map((d, i) => (
          <View key={d.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 11.5, fontWeight: '600', color: colors.inkSoft }}>
                {d.name}
              </Text>
              <Text style={{ fontSize: 10.5, color: colors.muted }}>
                {((d.value / total) * 100).toFixed(0)}% · {formatMoney(d.value, currency, { compact: true })}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: spacing.sm },
  donutCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
});

export const chartCardRadius = radius.xl;
