import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCategoryColor } from '../data/defaults';
import type { ParserSchema, ThemeMode, Transaction } from '../types';
import {
  formatCompactTRY,
  formatCurrency,
  formatMonthLabel,
  formatShortMonthLabel,
  getMonthKey,
  getRecentMonthKeys,
} from '../utils/formatters';

interface StackedCashflowChartProps {
  transactions: Transaction[];
  schema: ParserSchema;
  selectedMonth: string;
  theme: ThemeMode;
  onSelectMonth: (monthKey: string) => void;
}

interface ChartDatum {
  monthKey: string;
  label: string;
  fullLabel: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  __netSavings: number;
  __deficit: number;
  realCategories: Record<string, number>;
  [key: string]: unknown;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  categories: string[];
}

function CustomTooltip({ active, payload, categories }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0].payload;
  const { fullLabel, totalIncome, totalExpense, netBalance, realCategories } = datum;

  const activeCategories = categories
    .map((cat, idx) => ({
      name: cat,
      amount: realCategories[cat] ?? 0,
      color: getCategoryColor(cat, idx),
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const pctOfIncome = (val: number) =>
    totalIncome > 0 ? `%${((val / totalIncome) * 100).toFixed(1)}` : '—';

  return (
    <div className="w-64 max-w-[82vw] rounded-2xl border border-white/15 bg-[#0D1417]/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
        <span className="font-bold text-white">{fullLabel}</span>
        <span className="font-mono-num text-[11px] text-emerald-400">
          Gelir: {formatCurrency(totalIncome)}
        </span>
      </div>

      {activeCategories.length === 0 ? (
        <p className="py-1 text-slate-400">Bu ay için gider kaydı yok.</p>
      ) : (
        <div className="space-y-1.5">
          {activeCategories.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-slate-200">{item.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 font-mono-num">
                <span className="font-semibold text-white">{formatCurrency(item.amount)}</span>
                <span className="text-[10px] text-slate-400">({pctOfIncome(item.amount)})</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-slate-300">Toplam Gider</span>
          <span className="font-mono-num font-semibold text-red-400">
            {formatCurrency(totalExpense)} ({pctOfIncome(totalExpense)})
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className={netBalance >= 0 ? 'text-emerald-300' : 'text-red-300'}>
            {netBalance >= 0 ? 'Kalan Net Tasarruf' : 'Geliri Aşan Açık'}
          </span>
          <span
            className={`font-mono-num font-bold ${
              netBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {netBalance >= 0 ? '+' : ''}
            {formatCurrency(netBalance)} ({pctOfIncome(Math.abs(netBalance))})
          </span>
        </div>
      </div>
    </div>
  );
}

export function StackedCashflowChart({
  transactions,
  schema,
  selectedMonth,
  theme,
  onSelectMonth,
}: StackedCashflowChartProps) {
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);
  const [inspectedMonth, setInspectedMonth] = useState<string | null>(null);

  const allExpenseCategories = useMemo(() => {
    const set = new Set<string>(schema.expenseCategories);
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.category) {
        set.add(tx.category);
      }
    }
    return Array.from(set);
  }, [schema.expenseCategories, transactions]);

  const chartData = useMemo<ChartDatum[]>(() => {
    const months = getRecentMonthKeys(selectedMonth, rangeMonths);
    return months.map((mk) => {
      const monthTxs = transactions.filter((tx) => getMonthKey(tx.date) === mk);
      const totalIncome = monthTxs
        .filter((tx) => tx.type === 'income')
        .reduce((sum, tx) => sum + tx.amount, 0);

      const realCategories: Record<string, number> = {};
      let totalExpense = 0;
      for (const tx of monthTxs) {
        if (tx.type === 'expense') {
          realCategories[tx.category] = (realCategories[tx.category] ?? 0) + tx.amount;
          totalExpense += tx.amount;
        }
      }

      const netBalance = totalIncome - totalExpense;
      const datum: ChartDatum = {
        monthKey: mk,
        label: formatShortMonthLabel(mk),
        fullLabel: formatMonthLabel(mk),
        totalIncome,
        totalExpense,
        netBalance,
        __netSavings: netBalance > 0 ? netBalance : 0,
        __deficit: netBalance < 0 ? Math.abs(netBalance) : 0,
        realCategories,
      };

      // When totalExpense > totalIncome, scale base category bars cleanly to totalIncome
      // so the red __deficit layer visibly protrudes above the income ceiling,
      // while CustomTooltip always shows exact realCategories TL and % values!
      const expenseScale =
        totalExpense > totalIncome && totalExpense > 0
          ? totalIncome > 0
            ? totalIncome / totalExpense
            : 0
          : 1;

      for (const cat of allExpenseCategories) {
        const realVal = realCategories[cat] ?? 0;
        datum[`cat_${cat}`] = Math.round(realVal * expenseScale * 100) / 100;
      }

      return datum;
    });
  }, [transactions, selectedMonth, rangeMonths, allExpenseCategories]);

  const usedCategories = useMemo(() => {
    return allExpenseCategories.filter((cat) =>
      chartData.some((d) => (d.realCategories[cat] ?? 0) > 0)
    );
  }, [allExpenseCategories, chartData]);

  const activeDatum = useMemo(() => {
    const target = inspectedMonth ?? selectedMonth;
    return chartData.find((d) => d.monthKey === target) ?? chartData[chartData.length - 1];
  }, [chartData, inspectedMonth, selectedMonth]);

  const axisColor = theme === 'dark' ? '#8CA1AA' : '#52656D';
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,26,0.08)';

  return (
    <section className="app-surface rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight">Aylık Gelir &amp; Gider Dağılımı</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Sütun yüksekliği geliri baz alır; üst katman net tasarrufu veya aşımı gösterir
          </p>
        </div>

        <div className="flex shrink-0 items-center rounded-xl bg-black/10 p-1 dark:bg-white/5">
          {([6, 12] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRangeMonths(m)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                rangeMonths === m
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m} Ay
            </button>
          ))}
        </div>
      </div>

      <div className="h-[280px] w-full min-w-0 select-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 6, left: -14, bottom: 2 }}
            barCategoryGap={rangeMonths === 12 ? '16%' : '26%'}
            onClick={(state) => {
              const idx =
                typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
              if (idx >= 0 && chartData[idx]) {
                setInspectedMonth(chartData[idx].monthKey);
              }
            }}
          >
            <defs>
              <pattern
                id="savingsStripe"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="rgba(34, 197, 94, 0.24)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="rgba(34, 197, 94, 0.55)"
                  strokeWidth="2.5"
                />
              </pattern>
              <pattern
                id="deficitStripe"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-45)"
              >
                <rect width="8" height="8" fill="#EF4444" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="rgba(127, 29, 29, 0.65)"
                  strokeWidth="3"
                />
              </pattern>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
            <XAxis
              dataKey="label"
              tick={{ fill: axisColor, fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v: number) => formatCompactTRY(v)}
              tick={{ fill: axisColor, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              cursor={{
                fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,26,0.04)',
              }}
              content={<CustomTooltip categories={allExpenseCategories} />}
            />

            {allExpenseCategories.map((cat, idx) => (
              <Bar
                key={cat}
                dataKey={`cat_${cat}`}
                name={cat}
                stackId="cashflow"
                fill={getCategoryColor(cat, idx)}
                maxBarSize={44}
                isAnimationActive={true}
                animationDuration={450}
              />
            ))}

            <Bar
              dataKey="__netSavings"
              name="Kalan Net Bakiye / Tasarruf"
              stackId="cashflow"
              fill="url(#savingsStripe)"
              stroke="#22C55E"
              strokeWidth={1.25}
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
              isAnimationActive={true}
              animationDuration={450}
            />

            <Bar
              dataKey="__deficit"
              name="Geliri Aşan Açık"
              stackId="cashflow"
              fill="url(#deficitStripe)"
              stroke="#DC2626"
              strokeWidth={1.25}
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
              isAnimationActive={true}
              animationDuration={450}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Interactive Legend */}
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[var(--border-subtle)] pt-3">
        {usedCategories.map((cat) => {
          const idx = allExpenseCategories.indexOf(cat);
          return (
            <div key={cat} className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: getCategoryColor(cat, idx) }}
              />
              <span>{cat}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-500">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-emerald-500 bg-emerald-500/30" />
          <span>Kalan Tasarruf</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-red-500">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-red-500" />
          <span>Gelir Aşımı</span>
        </div>
      </div>

      {/* Mobile Tap Summary Bar for Selected/Tapped Month */}
      {activeDatum && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/[0.04] px-3 py-2.5 text-xs dark:bg-white/[0.04]">
          <div className="min-w-0">
            <span className="font-bold text-[var(--text-primary)]">{activeDatum.fullLabel}:</span>{' '}
            <span className="font-mono-num text-emerald-500">
              {formatCurrency(activeDatum.totalIncome)}
            </span>{' '}
            <span className="text-[var(--text-muted)]">gelir /</span>{' '}
            <span className="font-mono-num text-red-400">
              {formatCurrency(activeDatum.totalExpense)}
            </span>{' '}
            <span className="text-[var(--text-muted)]">gider</span>
          </div>
          {activeDatum.monthKey !== selectedMonth && (
            <button
              type="button"
              onClick={() => {
                onSelectMonth(activeDatum.monthKey);
                setInspectedMonth(null);
              }}
              className="min-h-[36px] rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-500 transition hover:bg-emerald-500/25"
            >
              Bu Aya Geç
            </button>
          )}
        </div>
      )}
    </section>
  );
}
