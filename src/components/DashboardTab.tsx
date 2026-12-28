import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { getCategoryColor } from '../data/defaults';
import type { EmergencyFund, ParserSchema, ThemeMode, Transaction } from '../types';
import {
  formatCurrency,
  formatDateForDisplay,
  formatMonthLabel,
  getDaysRemaining,
  getMonthKey,
  getTodayIso,
  shiftMonthKey,
} from '../utils/formatters';
import { StackedCashflowChart } from './StackedCashflowChart';

interface DashboardTabProps {
  transactions: Transaction[];
  schema: ParserSchema;
  budgets: Record<string, number>;
  emergencyFund: EmergencyFund;
  selectedMonth: string;
  theme: ThemeMode;
  onSelectMonth: (monthKey: string) => void;
  onTogglePaid: (id: string) => void;
  onUpdateBudget: (category: string, limit: number) => void;
  onUpdateEmergencyFund: (fund: EmergencyFund) => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function DashboardTab({
  transactions,
  schema,
  budgets,
  emergencyFund,
  selectedMonth,
  theme,
  onSelectMonth,
  onTogglePaid,
  onUpdateBudget,
  onUpdateEmergencyFund,
  onShowToast,
}: DashboardTabProps) {
  const [editingFund, setEditingFund] = useState(false);
  const [fundCurrentInput, setFundCurrentInput] = useState('');
  const [fundTargetInput, setFundTargetInput] = useState('');

  const [editingBudgetCat, setEditingBudgetCat] = useState<string | null>(null);
  const [budgetLimitInput, setBudgetLimitInput] = useState('');

  const currentMonthKey = getTodayIso().slice(0, 7);

  const monthStats = useMemo(() => {
    const monthTxs = transactions.filter((tx) => getMonthKey(tx.date) === selectedMonth);
    const totalIncome = monthTxs
      .filter((tx) => tx.type === 'income')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const totalExpense = monthTxs
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const netBalance = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? (netBalance / totalIncome) * 100 : 0;

    const categorySpent: Record<string, number> = {};
    for (const tx of monthTxs) {
      if (tx.type === 'expense') {
        categorySpent[tx.category] = (categorySpent[tx.category] ?? 0) + tx.amount;
      }
    }

    return { totalIncome, totalExpense, netBalance, savingsRate, categorySpent };
  }, [transactions, selectedMonth]);

  // Upcoming unpaid payments due within <= 7 days (or overdue)
  const upcomingAlerts = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'expense' && !tx.isPaid && tx.dueDate)
      .map((tx) => ({
        tx,
        daysRemaining: getDaysRemaining(tx.dueDate) ?? 999,
      }))
      .filter((item) => item.daysRemaining <= 7)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [transactions]);

  const budgetCategories = useMemo(() => {
    const set = new Set<string>(schema.expenseCategories);
    for (const cat of Object.keys(monthStats.categorySpent)) {
      set.add(cat);
    }
    return Array.from(set);
  }, [schema.expenseCategories, monthStats.categorySpent]);

  const fundPct =
    emergencyFund.target > 0
      ? Math.min(100, Math.round((emergencyFund.current / emergencyFund.target) * 100))
      : 0;

  const openFundEditor = () => {
    setFundCurrentInput(String(emergencyFund.current));
    setFundTargetInput(String(emergencyFund.target));
    setEditingFund(true);
  };

  const saveFundEditor = () => {
    const current = Number(fundCurrentInput.replace(',', '.'));
    const target = Number(fundTargetInput.replace(',', '.'));
    if (!Number.isFinite(current) || current < 0 || !Number.isFinite(target) || target < 0) {
      onShowToast('Lütfen geçerli tutarlar girin.', 'error');
      return;
    }
    onUpdateEmergencyFund({ current, target });
    setEditingFund(false);
    onShowToast('Acil durum fonu güncellendi', 'success');
  };

  const startBudgetEdit = (cat: string) => {
    setEditingBudgetCat(cat);
    setBudgetLimitInput(String(budgets[cat] ?? 0));
  };

  const saveBudgetEdit = (cat: string) => {
    const val = Number(budgetLimitInput.replace(',', '.'));
    if (!Number.isFinite(val) || val < 0) {
      onShowToast('Geçerli bir limit tutarı girin.', 'error');
      return;
    }
    onUpdateBudget(cat, val);
    setEditingBudgetCat(null);
    onShowToast(`${cat} bütçe limiti güncellendi`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Month Selector Bar */}
      <div className="app-surface flex items-center justify-between gap-2 rounded-2xl px-2 py-2">
        <button
          type="button"
          id="prev-month-btn"
          onClick={() => onSelectMonth(shiftMonthKey(selectedMonth, -1))}
          aria-label="Önceki ay"
          className="touch-target flex items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 flex-col items-center">
          <span className="text-base font-extrabold tracking-tight">
            {formatMonthLabel(selectedMonth)}
          </span>
          {selectedMonth !== currentMonthKey && (
            <button
              type="button"
              onClick={() => onSelectMonth(currentMonthKey)}
              className="mt-0.5 text-[11px] font-semibold text-emerald-500 underline-offset-2 hover:underline"
            >
              Bu aya dön
            </button>
          )}
        </div>

        <button
          type="button"
          id="next-month-btn"
          onClick={() => onSelectMonth(shiftMonthKey(selectedMonth, 1))}
          aria-label="Sonraki ay"
          className="touch-target flex items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Upcoming Payment Alerts (<= 7 days or overdue) */}
      {upcomingAlerts.length > 0 && (
        <section
          aria-label="Yaklaşan Ödeme Uyarıları"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 dark:bg-amber-500/[0.09]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-500" />
              <h2 className="truncate text-sm font-bold text-amber-700 dark:text-amber-300">
                Yaklaşan Ödemeler ({upcomingAlerts.length})
              </h2>
            </div>
            <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              ≤ 7 Gün
            </span>
          </div>

          <div className="space-y-2">
            {upcomingAlerts.map(({ tx, daysRemaining }) => {
              const isOverdue = daysRemaining < 0;
              const isUrgent = daysRemaining <= 2;
              const badgeText = isOverdue
                ? `${Math.abs(daysRemaining)} gün gecikti`
                : daysRemaining === 0
                  ? 'Bugün son gün'
                  : `${daysRemaining} gün kaldı`;

              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-white/80 p-2.5 shadow-xs dark:bg-[#0F171A]/75"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {tx.account}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isOverdue || isUrgent
                            ? 'bg-red-500/15 text-red-500'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {badgeText}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {tx.category} • Son Ödeme: {formatDateForDisplay(tx.dueDate, schema.dateFormat)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-red-500">
                      {formatCurrency(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePaid(tx.id);
                        onShowToast(`${tx.account} ödendi olarak işaretlendi`, 'success');
                      }}
                      className="touch-target flex items-center justify-center rounded-xl bg-emerald-500/15 px-2.5 text-xs font-bold text-emerald-600 transition active:scale-95 dark:text-emerald-400"
                      title="Ödendi olarak işaretle"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4 Summary Cards Grid */}
      <section className="grid grid-cols-2 gap-3">
        {/* Total Income */}
        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-xs font-semibold text-[var(--text-muted)]">
              Toplam Gelir
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-num truncate text-lg font-extrabold text-emerald-500 sm:text-xl">
            {formatCurrency(monthStats.totalIncome)}
          </p>
          <p className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
            {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        {/* Total Expense */}
        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-xs font-semibold text-[var(--text-muted)]">
              Toplam Gider
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-500">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-num truncate text-lg font-extrabold text-red-500 sm:text-xl">
            {formatCurrency(monthStats.totalExpense)}
          </p>
          <p className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
            {monthStats.totalIncome > 0
              ? `Gelirin %${Math.round((monthStats.totalExpense / monthStats.totalIncome) * 100)}'i`
              : 'Gider toplamı'}
          </p>
        </div>

        {/* Net Balance / Savings */}
        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-xs font-semibold text-[var(--text-muted)]">
              Net Bakiye
            </span>
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                monthStats.netBalance >= 0
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-red-500/15 text-red-500'
              }`}
            >
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`font-mono-num truncate text-lg font-extrabold sm:text-xl ${
              monthStats.netBalance >= 0 ? 'text-emerald-500' : 'text-red-500'
            }`}
          >
            {monthStats.netBalance >= 0 ? '+' : ''}
            {formatCurrency(monthStats.netBalance)}
          </p>
          <p className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
            Tasarruf: %{monthStats.savingsRate.toFixed(1)}
          </p>
        </div>

        {/* Emergency Fund */}
        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-xs font-semibold text-[var(--text-muted)]">
              Acil Durum Fonu
            </span>
            <button
              type="button"
              onClick={openFundEditor}
              aria-label="Acil durum fonunu düzenle"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 transition hover:bg-amber-500/25"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="font-mono-num truncate text-lg font-extrabold text-amber-500 sm:text-xl">
            {formatCurrency(emergencyFund.current)}
          </p>
          <div className="mt-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${fundPct}%` }}
              />
            </div>
            <p className="mt-1 truncate text-[10px] text-[var(--text-muted)]">
              Hedef: {formatCurrency(emergencyFund.target)} (%{fundPct})
            </p>
          </div>
        </div>
      </section>

      {/* Emergency Fund Inline Editor */}
      {editingFund && (
        <div className="app-surface rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-amber-500" />
              <h3 className="text-sm font-bold">Acil Durum Fonunu Düzenle</h3>
            </div>
            <button
              type="button"
              onClick={() => setEditingFund(false)}
              className="touch-target flex items-center justify-center rounded-xl text-[var(--text-muted)]"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Mevcut Birikim (₺)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={fundCurrentInput}
                onChange={(e) => setFundCurrentInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2.5 text-base font-semibold outline-none focus:border-amber-500 dark:bg-white/5"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Hedef Tutar (₺)
              </span>
              <input
                type="number"
                inputMode="decimal"
                value={fundTargetInput}
                onChange={(e) => setFundTargetInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2.5 text-base font-semibold outline-none focus:border-amber-500 dark:bg-white/5"
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingFund(false)}
              className="touch-target rounded-xl border border-[var(--border-subtle)] px-4 text-sm font-semibold text-[var(--text-secondary)]"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={saveFundEditor}
              className="touch-target rounded-xl bg-amber-500 px-5 text-sm font-bold text-slate-950 transition active:scale-95"
            >
              Kaydet
            </button>
          </div>
        </div>
      )}

      {/* Main Stacked Bar Chart */}
      <StackedCashflowChart
        transactions={transactions}
        schema={schema}
        selectedMonth={selectedMonth}
        theme={theme}
        onSelectMonth={onSelectMonth}
      />

      {/* Category Budget Limits */}
      <section className="app-surface rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <PiggyBank className="h-5 w-5 shrink-0 text-emerald-500" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-tight">
                Kategori Bütçe Limitleri
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Limit belirlemek için kalem ikonuna dokunun
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {budgetCategories.map((cat, idx) => {
            const spent = monthStats.categorySpent[cat] ?? 0;
            const limit = budgets[cat] ?? 0;
            const ratio = limit > 0 ? (spent / limit) * 100 : 0;
            const clampedPct = Math.min(100, Math.round(ratio));
            const isOver = limit > 0 && spent > limit;
            const isWarn = limit > 0 && !isOver && ratio >= 80;
            const barColor = isOver
              ? '#EF4444'
              : isWarn
                ? '#F59E0B'
                : getCategoryColor(cat, idx);

            const isEditing = editingBudgetCat === cat;

            return (
              <div
                key={cat}
                className="rounded-xl border border-[var(--border-subtle)] bg-black/[0.025] p-3 dark:bg-white/[0.025]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: getCategoryColor(cat, idx) }}
                    />
                    <span className="truncate text-sm font-bold">{cat}</span>
                  </div>

                  {!isEditing ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right font-mono-num text-xs">
                        <span
                          className={`font-bold ${
                            isOver
                              ? 'text-red-500'
                              : isWarn
                                ? 'text-amber-500'
                                : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {formatCurrency(spent)}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {' '}
                          / {limit > 0 ? formatCurrency(limit) : 'Limitsiz'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => startBudgetEdit(cat)}
                        aria-label={`${cat} limitini düzenle`}
                        className="touch-target flex items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        value={budgetLimitInput}
                        onChange={(e) => setBudgetLimitInput(e.target.value)}
                        aria-label={`${cat} yeni limit`}
                        className="w-28 rounded-xl border border-emerald-500/60 bg-black/10 px-2.5 py-1.5 text-base font-semibold outline-none dark:bg-white/10"
                      />
                      <button
                        type="button"
                        onClick={() => saveBudgetEdit(cat)}
                        aria-label="Limiti kaydet"
                        className="touch-target flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBudgetCat(null)}
                        aria-label="İptal"
                        className="touch-target flex items-center justify-center rounded-xl bg-black/10 text-[var(--text-secondary)] dark:bg-white/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {limit > 0 && (
                  <div className="mt-2">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${clampedPct}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span
                        className={`font-semibold ${
                          isOver
                            ? 'text-red-500'
                            : isWarn
                              ? 'text-amber-500'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        %{Math.round(ratio)} kullanıldı
                      </span>
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {isOver
                          ? `${formatCurrency(spent - limit)} aşıldı`
                          : `${formatCurrency(limit - spent)} kaldı`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
