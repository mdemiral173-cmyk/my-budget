import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Banknote,
  CalendarClock,
  Clock,
  CreditCard,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import type { ParserSchema, Transaction } from '../types';
import {
  formatCurrency,
  formatDateForDisplay,
  formatMonthLabel,
  getDaysRemaining,
  getMonthKey,
} from '../utils/formatters';

interface PaymentsTabProps {
  transactions: Transaction[];
  schema: ParserSchema;
  selectedMonth: string;
  onTogglePaid: (id: string) => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

const FIXED_CATEGORY_HINTS = ['kira', 'aidat', 'yakıt', 'fatura'];

function isCreditCardTx(tx: Transaction): boolean {
  const cat = tx.category.toLocaleLowerCase('tr-TR');
  const desc = tx.description.toLocaleLowerCase('tr-TR');
  return cat.includes('kredi kart') || cat.includes('ekstre') || desc.includes('ekstre');
}

function isFixedExpenseTx(tx: Transaction): boolean {
  if (isCreditCardTx(tx)) return false;
  const cat = tx.category.toLocaleLowerCase('tr-TR');
  return Boolean(tx.dueDate) || FIXED_CATEGORY_HINTS.some((h) => cat.includes(h));
}

export function PaymentsTab({
  transactions,
  schema,
  selectedMonth,
  onTogglePaid,
  onShowToast,
}: PaymentsTabProps) {
  const [scope, setScope] = useState<'month' | 'pending' | 'all'>('month');

  const scopedExpenses = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (tx.type !== 'expense') return false;
        if (scope === 'pending') return !tx.isPaid;
        if (scope === 'month') return getMonthKey(tx.date) === selectedMonth;
        return true;
      })
      .sort((a, b) => {
        if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
        return (a.dueDate ?? a.date).localeCompare(b.dueDate ?? b.date);
      });
  }, [transactions, scope, selectedMonth]);

  const creditCards = useMemo(() => scopedExpenses.filter(isCreditCardTx), [scopedExpenses]);
  const fixedExpenses = useMemo(() => scopedExpenses.filter(isFixedExpenseTx), [scopedExpenses]);

  const monthIncomes = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'income' && getMonthKey(tx.date) === selectedMonth)
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, selectedMonth]);

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, { total: number; items: Transaction[] }>();
    for (const tx of monthIncomes) {
      const entry = map.get(tx.category) ?? { total: 0, items: [] };
      entry.total += tx.amount;
      entry.items.push(tx);
      map.set(tx.category, entry);
    }
    return Array.from(map.entries());
  }, [monthIncomes]);

  const paymentSummary = useMemo(() => {
    const tracked = [...creditCards, ...fixedExpenses];
    const pendingTotal = tracked.filter((t) => !t.isPaid).reduce((s, t) => s + t.amount, 0);
    const paidTotal = tracked.filter((t) => t.isPaid).reduce((s, t) => s + t.amount, 0);
    const urgentCount = tracked.filter((t) => {
      if (t.isPaid || !t.dueDate) return false;
      const rem = getDaysRemaining(t.dueDate);
      return rem !== null && rem <= 7;
    }).length;
    return { pendingTotal, paidTotal, urgentCount };
  }, [creditCards, fixedExpenses]);

  const renderPaymentRow = (tx: Transaction) => {
    const daysRemaining = getDaysRemaining(tx.dueDate);
    let badgeText = 'Tarih yok';
    let badgeClass = 'bg-black/5 text-[var(--text-muted)] dark:bg-white/10';

    if (tx.isPaid) {
      badgeText = 'Ödendi';
      badgeClass = 'bg-emerald-500/15 text-emerald-500';
    } else if (daysRemaining !== null) {
      if (daysRemaining < 0) {
        badgeText = `${Math.abs(daysRemaining)} gün gecikti`;
        badgeClass = 'bg-red-500/15 text-red-500';
      } else if (daysRemaining === 0) {
        badgeText = 'Bugün son gün';
        badgeClass = 'bg-red-500/15 text-red-500';
      } else if (daysRemaining <= 7) {
        badgeText = `${daysRemaining} gün kaldı`;
        badgeClass = 'bg-amber-500/15 text-amber-500';
      } else {
        badgeText = `${daysRemaining} gün kaldı`;
        badgeClass = 'bg-sky-500/15 text-sky-400';
      }
    }

    return (
      <div
        key={tx.id}
        className={`rounded-2xl border p-3.5 transition ${
          tx.isPaid
            ? 'border-[var(--border-subtle)] bg-black/[0.015] opacity-80 dark:bg-white/[0.015]'
            : 'border-[var(--border-subtle)] bg-black/[0.03] dark:bg-white/[0.03]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-extrabold">{tx.account}</span>
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}>
                {badgeText}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
              {tx.category} • {tx.description}
            </p>
            <p className="mt-1 flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)]">
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Son Ödeme:{' '}
                {tx.dueDate
                  ? formatDateForDisplay(tx.dueDate, schema.dateFormat)
                  : formatDateForDisplay(tx.date, schema.dateFormat)}
              </span>
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="font-mono-num text-base font-extrabold text-red-500">
              {formatCurrency(tx.amount)}
            </span>
            <button
              type="button"
              onClick={() => {
                onTogglePaid(tx.id);
                onShowToast(
                  tx.isPaid
                    ? `${tx.account} "Bekliyor" olarak işaretlendi`
                    : `${tx.account} "Ödendi" olarak işaretlendi`,
                  tx.isPaid ? 'info' : 'success'
                );
              }}
              className={`touch-target flex items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition active:scale-95 ${
                tx.isPaid
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              {tx.isPaid ? (
                <>
                  <BadgeCheck className="h-4 w-4" />
                  <span>Ödendi</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" />
                  <span>Bekliyor</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <span className="block truncate text-xs font-semibold text-[var(--text-muted)]">
            Bekleyen Ödemeler
          </span>
          <p className="font-mono-num mt-1 truncate text-lg font-extrabold text-amber-500">
            {formatCurrency(paymentSummary.pendingTotal)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            {paymentSummary.urgentCount > 0
              ? `${paymentSummary.urgentCount} acil ödeme (≤7 gün)`
              : 'Acil gecikme yok'}
          </span>
        </div>

        <div className="app-surface min-w-0 rounded-2xl p-3.5">
          <span className="block truncate text-xs font-semibold text-[var(--text-muted)]">
            Ödenen Kart &amp; Sabit
          </span>
          <p className="font-mono-num mt-1 truncate text-lg font-extrabold text-emerald-500">
            {formatCurrency(paymentSummary.paidTotal)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            {scope === 'month' ? formatMonthLabel(selectedMonth) : 'Seçili kapsam'}
          </span>
        </div>
      </div>

      {/* Scope Filter */}
      <div className="app-surface grid grid-cols-3 gap-1.5 rounded-2xl p-1.5">
        {[
          { id: 'month' as const, label: formatMonthLabel(selectedMonth) },
          { id: 'pending' as const, label: 'Bekleyenler' },
          { id: 'all' as const, label: 'Tümü' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScope(item.id)}
            className={`touch-target truncate rounded-xl px-2 text-xs font-bold transition ${
              scope === item.id
                ? 'bg-emerald-500 text-slate-950'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Credit Cards Section */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-red-500" />
            <h2 className="text-base font-bold tracking-tight">
              Kredi Kartı Ekstreleri ({creditCards.length})
            </h2>
          </div>
        </div>

        {creditCards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
            Bu kapsamda kredi kartı ekstresi bulunmuyor.
          </p>
        ) : (
          <div className="space-y-2.5">{creditCards.map(renderPaymentRow)}</div>
        )}
      </section>

      {/* Fixed Expenses Section */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-amber-500" />
          <h2 className="text-base font-bold tracking-tight">
            Sabit &amp; Vadeli Giderler ({fixedExpenses.length})
          </h2>
        </div>

        {fixedExpenses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
            Bu kapsamda sabit gider kaydı bulunmuyor.
          </p>
        ) : (
          <div className="space-y-2.5">{fixedExpenses.map(renderPaymentRow)}</div>
        )}
      </section>

      {/* Income Sources Summary */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-500" />
            <h2 className="text-base font-bold tracking-tight">
              Gelir Kaynakları ({formatMonthLabel(selectedMonth)})
            </h2>
          </div>
        </div>

        {incomeByCategory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
            Bu ay için henüz gelir kaydı yok.
          </p>
        ) : (
          <div className="space-y-2.5">
            {incomeByCategory.map(([category, group]) => {
              const isNema =
                category.toLocaleLowerCase('tr-TR').includes('faiz') ||
                category.toLocaleLowerCase('tr-TR').includes('nema');
              return (
                <div
                  key={category}
                  className="rounded-xl border border-[var(--border-subtle)] bg-black/[0.02] p-3 dark:bg-white/[0.02]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold ${
                          isNema
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-emerald-500/15 text-emerald-500'
                        }`}
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        {category}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        ({group.items.length} kayıt)
                      </span>
                    </div>
                    <span className="font-mono-num text-sm font-extrabold text-emerald-500">
                      +{formatCurrency(group.total)}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                    {group.items.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"
                      >
                        <span className="truncate">
                          {tx.account} — {tx.description}
                        </span>
                        <span className="shrink-0 font-mono-num text-[11px] text-[var(--text-muted)]">
                          {formatDateForDisplay(tx.date, schema.dateFormat)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
