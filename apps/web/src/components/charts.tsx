'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatMoney,
  monthLabel,
  type ProfitAndLossRow,
  type VatSummaryRow,
} from '@nexledger/shared';

const CHART_COLORS = ['#0d9488', '#f59e0b', '#6366f1', '#f43f5e', '#0ea5e9', '#8b5cf6', '#94a3b8'];

function compact(value: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string; dataKey?: string }>;
  label?: string | number;
  currency: string;
}

function MoneyTooltip({ active, payload, label, currency }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1.5 font-medium text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-muted-foreground">{p.name}</span>
            <span className="num ml-4 font-medium text-foreground">
              {formatMoney(Number(p.value ?? 0), currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------- Revenue vs Expenses area ------------------------ */

export function RevenueExpenseChart({
  rows,
  currency,
  height = 270,
}: {
  rows: ProfitAndLossRow[];
  currency: string;
  height?: number;
}) {
  const months = Array.from(new Set(rows.map((r) => r.period_month)))
    .sort()
    .slice(-6);
  const data = months.map((m) => {
    const monthRows = rows.filter((r) => r.period_month === m);
    return {
      month: monthLabel(m),
      revenue: Math.round(monthRows.filter((r) => r.category === 'revenue').reduce((s, r) => s + r.amount_base, 0)),
      expenses: Math.round(monthRows.filter((r) => r.category === 'expense').reduce((s, r) => s + r.amount_base, 0)),
    };
  });

  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
        No posted revenue or expenses yet.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0d9488" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#0d9488" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf3" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={8} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickFormatter={(v) => compact(Number(v))}
            width={54}
          />
          <Tooltip content={(props) => <MoneyTooltip {...(props as object)} currency={currency} />} cursor={{ stroke: '#cbd5e1', strokeDasharray: '4 4' }} />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="#0d9488"
            strokeWidth={2.2}
            fill="url(#revFill)"
            activeDot={{ r: 4 }}
          />
          <Area
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="#f59e0b"
            strokeWidth={2.2}
            fill="url(#expFill)"
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------------------------- Expense donut ---------------------------- */

export function ExpenseDonutChart({
  rows,
  currency,
}: {
  rows: ProfitAndLossRow[];
  currency: string;
}) {
  const byAccount = new Map<string, number>();
  for (const r of rows) {
    if (r.category !== 'expense') continue;
    byAccount.set(r.account_name, (byAccount.get(r.account_name) ?? 0) + r.amount_base);
  }
  const sorted = [...byAccount.entries()]
    .map(([name, value]) => ({ name, value: Math.round(Math.max(0, value)) }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  let data = sorted;
  if (sorted.length > 5) {
    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((s, d) => s + d.value, 0);
    data = [...top, { name: 'Other', value: rest }];
  }
  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
        No expenses posted yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-[190px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={(props) => <MoneyTooltip {...(props as object)} currency={currency} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Total</span>
          <span className="num text-sm font-semibold text-foreground">{formatMoney(total, currency, { compact: true })}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2.5">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2.5 text-xs">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={d.name}>
              {d.name}
            </span>
            <span className="num shrink-0 font-medium text-foreground">
              {formatMoney(d.value, currency, { compact: true })}
            </span>
            <span className="num w-9 shrink-0 text-right text-muted-foreground">
              {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------ VAT bars ------------------------------ */

export function VatBarChart({ rows, currency }: { rows: VatSummaryRow[]; currency: string }) {
  const data = [...rows]
    .sort((a, b) => a.vat_period.localeCompare(b.vat_period))
    .slice(-6)
    .map((r) => ({
      period: monthLabel(r.vat_period),
      output: Math.round(r.output_vat_payable),
      input: Math.round(r.input_vat_recoverable),
    }));

  if (data.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
        No VAT activity posted yet.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: 250 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf3" />
          <XAxis dataKey="period" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={8} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickFormatter={(v) => compact(Number(v))}
            width={54}
          />
          <Tooltip content={(props) => <MoneyTooltip {...(props as object)} currency={currency} />} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
          <Bar dataKey="output" name="Output VAT (collected)" fill="#0d9488" radius={[5, 5, 0, 0]} maxBarSize={34} />
          <Bar dataKey="input" name="Input VAT (recoverable)" fill="#f59e0b" radius={[5, 5, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
