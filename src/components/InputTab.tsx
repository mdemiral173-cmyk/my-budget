import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Edit3,
  Filter,
  ListPlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ParsedPreviewRow, ParserSchema, Transaction, TransactionType } from '../types';
import {
  formatCurrency,
  formatDateForDisplay,
  formatMonthLabel,
  getMonthKey,
  getTodayIso,
} from '../utils/formatters';
import { parseBulkInput } from '../utils/parser';

interface InputTabProps {
  transactions: Transaction[];
  schema: ParserSchema;
  selectedMonth: string;
  devMode: boolean;
  onAddTransactions: (items: Omit<Transaction, 'id' | 'createdAt'>[]) => number;
  onUpdateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id'>>) => void;
  onDeleteTransaction: (id: string) => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function InputTab({
  transactions,
  schema,
  selectedMonth,
  devMode,
  onAddTransactions,
  onUpdateTransaction,
  onDeleteTransaction,
  onShowToast,
}: InputTabProps) {
  const [entryMode, setEntryMode] = useState<'manual' | 'bulk'>('manual');
  const effectiveEntryMode: 'manual' | 'bulk' = devMode ? entryMode : 'manual';

  // Bulk input state
  const [bulkText, setBulkText] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedPreviewRow[] | null>(null);

  // Manual form state
  const [mType, setMType] = useState<TransactionType>('expense');
  const [mDate, setMDate] = useState<string>(getTodayIso());
  const [mDueDate, setMDueDate] = useState<string>('');
  const [mAmount, setMAmount] = useState<string>('');
  const [mAccount, setMAccount] = useState<string>('');
  const [mCategory, setMCategory] = useState<string>(schema.expenseCategories[0] ?? 'Diğer');
  const [mDescription, setMDescription] = useState<string>('');
  const [mIsPaid, setMIsPaid] = useState<boolean>(true);

  // List filters
  const [filterScope, setFilterScope] = useState<'month' | 'all'>('month');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterAccount, setFilterAccount] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Edit modal state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const activeCategoryOptions =
    mType === 'income' ? schema.incomeCategories : schema.expenseCategories;

  const handleManualTypeSwitch = (nextType: TransactionType) => {
    setMType(nextType);
    const list = nextType === 'income' ? schema.incomeCategories : schema.expenseCategories;
    setMCategory(list[0] ?? 'Diğer');
    if (nextType === 'income') {
      setMDueDate('');
      setMIsPaid(true);
    }
  };

  const handlePreviewParse = () => {
    if (!bulkText.trim()) {
      onShowToast('Ayrıştırmak için önce metin yapıştırın.', 'error');
      return;
    }
    const parsed = parseBulkInput(bulkText, schema);
    if (parsed.length === 0) {
      onShowToast('Ayrıştırılabilir satır bulunamadı.', 'error');
      return;
    }
    setPreviewRows(parsed);
    const validCount = parsed.filter((r) => r.status !== 'error').length;
    const errCount = parsed.length - validCount;
    onShowToast(
      errCount > 0
        ? `${validCount} geçerli, ${errCount} hatalı satır ayrıştırıldı`
        : `${validCount} satır başarıyla ayrıştırıldı`,
      errCount > 0 ? 'info' : 'success'
    );
  };

  const handleLoadSampleBulk = () => {
    const sep = ` ${schema.delimiter} `;
    const d1 = formatDateForDisplay(`${selectedMonth}-16`, schema.dateFormat);
    const d2 = formatDateForDisplay(`${selectedMonth}-19`, schema.dateFormat);
    const due1 = formatDateForDisplay(`${selectedMonth}-29`, schema.dateFormat);
    const incType = schema.types.income[0] ?? 'Gelir';
    const expType = schema.types.expense[0] ?? 'Gider';
    const ccCat = schema.expenseCategories[0] ?? 'Kredi Kartı Ekstresi';
    const marketCat =
      schema.expenseCategories.find((c) => c.toLocaleLowerCase('tr-TR').includes('market')) ??
      schema.expenseCategories[1] ??
      'Yemek & Market';
    const socialCat =
      schema.expenseCategories.find((c) => c.toLocaleLowerCase('tr-TR').includes('sosyal')) ??
      schema.expenseCategories[schema.expenseCategories.length - 1] ??
      'Sosyal Etkinlikler';
    const incCat = schema.incomeCategories[1] ?? schema.incomeCategories[0] ?? 'Faiz / Nema';

    const buildLine = (vals: Record<string, string>) =>
      schema.fieldsOrder.map((k) => vals[k] ?? '-').join(sep);

    const sampleLines = [
      buildLine({
        date: d1,
        type: expType,
        account: 'Akbank Axess',
        category: ccCat,
        amount: '9450',
        dueDate: due1,
        description: 'Axess Kredi Kartı Ekstresi',
      }),
      buildLine({
        date: d2,
        type: expType,
        account: 'Banka Kartı',
        category: marketCat,
        amount: '1.850,50 TL',
        dueDate: '-',
        description: 'Migros Haftalık Market',
      }),
      buildLine({
        date: d2,
        type: incType,
        account: 'Enpara',
        category: incCat,
        amount: '3200',
        dueDate: '-',
        description: 'Ek Mevduat Getirisi',
      }),
      buildLine({
        date: d2,
        type: expType,
        account: 'Yapı Kredi',
        category: socialCat,
        amount: '1650',
        dueDate: '-',
        description: 'Sinema ve Akşam Yemeği',
      }),
      `20 Aralık 2026 Opet yakıt harcaması tutar 1950 TL`,
    ];

    setBulkText(sampleLines.join('\n'));
    setPreviewRows(null);
    onShowToast('Örnek satırlar dolduruldu; Önizle butonuna dokunun', 'info');
  };

  const handleSaveParsedRows = () => {
    if (!previewRows) return;
    const validItems = previewRows
      .filter((r) => r.status !== 'error' && r.transaction)
      .map((r) => r.transaction!);

    if (validItems.length === 0) {
      onShowToast('Kaydedilecek geçerli kayıt bulunmuyor.', 'error');
      return;
    }

    const addedCount = onAddTransactions(validItems);
    setBulkText('');
    setPreviewRows(null);
    onShowToast(`${addedCount} kayıt başarıyla eklendi`, 'success');
  };

  const handleRemovePreviewRow = (lineNumber: number) => {
    setPreviewRows((prev) => {
      if (!prev) return null;
      const next = prev.filter((r) => r.lineNumber !== lineNumber);
      return next.length > 0 ? next : null;
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmt = Number(mAmount.replace(',', '.'));
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      onShowToast('Lütfen 0’dan büyük geçerli bir tutar girin.', 'error');
      return;
    }
    if (!mDate) {
      onShowToast('Lütfen geçerli bir tarih seçin.', 'error');
      return;
    }

    const finalCategory = activeCategoryOptions.includes(mCategory)
      ? mCategory
      : (activeCategoryOptions[0] ?? 'Diğer');

    onAddTransactions([
      {
        date: mDate,
        type: mType,
        account: mAccount.trim() || 'Genel Hesap',
        category: finalCategory,
        amount: Math.round(parsedAmt * 100) / 100,
        dueDate: mType === 'expense' && mDueDate ? mDueDate : undefined,
        description: mDescription.trim() || `${mAccount.trim() || 'Genel'} - ${finalCategory}`,
        isPaid: mType === 'income' ? true : mIsPaid,
      },
    ]);

    setMAmount('');
    setMDueDate('');
    setMDescription('');
    onShowToast('1 kayıt başarıyla eklendi', 'success');
  };

  const allCategoriesInRecords = useMemo(() => {
    const set = new Set<string>([...schema.incomeCategories, ...schema.expenseCategories]);
    transactions.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [schema, transactions]);

  const allAccountsInRecords = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t.account) set.add(t.account);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLocaleLowerCase('tr-TR').trim();
    return transactions
      .filter((tx) => {
        if (filterScope === 'month' && getMonthKey(tx.date) !== selectedMonth) return false;
        if (filterType !== 'all' && tx.type !== filterType) return false;
        if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
        if (filterAccount !== 'all' && tx.account !== filterAccount) return false;
        if (q) {
          const hay = `${tx.account} ${tx.category} ${tx.description} ${tx.amount}`.toLocaleLowerCase(
            'tr-TR'
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    transactions,
    filterScope,
    selectedMonth,
    filterType,
    filterCategory,
    filterAccount,
    searchQuery,
  ]);

  const validPreviewCount = previewRows
    ? previewRows.filter((r) => r.status !== 'error').length
    : 0;

  const saveEditModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    if (!Number.isFinite(editingTx.amount) || editingTx.amount <= 0) {
      onShowToast('Geçerli bir tutar girin.', 'error');
      return;
    }
    onUpdateTransaction(editingTx.id, {
      date: editingTx.date,
      type: editingTx.type,
      account: editingTx.account.trim() || 'Genel Hesap',
      category: editingTx.category,
      amount: Math.round(editingTx.amount * 100) / 100,
      dueDate: editingTx.type === 'expense' && editingTx.dueDate ? editingTx.dueDate : undefined,
      description: editingTx.description.trim(),
      isPaid: editingTx.type === 'income' ? true : editingTx.isPaid,
    });
    setEditingTx(null);
    onShowToast('Kayıt güncellendi', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Entry Mode Switcher — visible only when Developer Mode is enabled */}
      {devMode && (
        <div className="app-surface grid grid-cols-2 gap-1.5 rounded-2xl p-1.5">
          <button
            type="button"
            id="mode-manual-btn"
            onClick={() => setEntryMode('manual')}
            className={`touch-target flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
              effectiveEntryMode === 'manual'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">Manuel Giriş</span>
          </button>
          <button
            type="button"
            id="mode-bulk-btn"
            onClick={() => setEntryMode('bulk')}
            className={`touch-target flex items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition ${
              effectiveEntryMode === 'bulk'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ClipboardPaste className="h-4 w-4 shrink-0" />
            <span className="truncate">Toplu Metin Girişi</span>
          </button>
        </div>
      )}

      {/* BULK PASTE ENGINE (Developer Mode only) */}
      {effectiveEntryMode === 'bulk' ? (
        <section className="app-surface space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight">Toplu Metin / Ekstre Girişi</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Aktif ayırıcı: <code className="font-mono-num font-bold text-emerald-500">{schema.delimiter}</code> • Tarih:{' '}
                <code className="font-mono-num font-bold text-emerald-500">{schema.dateFormat}</code> • Serbest Türkçe satırlar da desteklenir
              </p>
            </div>
            <button
              type="button"
              id="fill-sample-bulk-btn"
              onClick={handleLoadSampleBulk}
              className="touch-target flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 text-xs font-bold text-amber-600 transition active:scale-95 dark:text-amber-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Örnek Doldur</span>
            </button>
          </div>

          <textarea
            id="bulk-input-textarea"
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`Her satıra 1 kayıt yapıştırın (AI çıktısı veya serbest metin):\n16.12.2026 ${schema.delimiter} Gider ${schema.delimiter} Yapı Kredi ${schema.delimiter} Kredi Kartı Ekstresi ${schema.delimiter} 18500 ${schema.delimiter} 26.12.2026 ${schema.delimiter} Aralık Ekstresi`}
            className="custom-scroll w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3 font-mono-num text-base outline-none transition focus:border-emerald-500 dark:bg-white/[0.04]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="preview-parse-btn"
              onClick={handlePreviewParse}
              className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-extrabold text-slate-950 shadow-md shadow-emerald-500/15 transition active:scale-[0.98]"
            >
              <ListPlus className="h-4.5 w-4.5 shrink-0" />
              <span>Önizle / Ayrıştır</span>
            </button>
            {bulkText && (
              <button
                type="button"
                onClick={() => {
                  setBulkText('');
                  setPreviewRows(null);
                  onShowToast('Metin alanı temizlendi', 'info');
                }}
                className="touch-target rounded-xl border border-[var(--border-subtle)] px-4 text-sm font-semibold text-[var(--text-secondary)]"
              >
                Temizle
              </button>
            )}
          </div>

          {/* Parsed Preview Table */}
          {previewRows && (
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Ayrıştırma Önizlemesi ({validPreviewCount}/{previewRows.length} geçerli)
                </span>
                <button
                  type="button"
                  id="save-parsed-btn"
                  disabled={validPreviewCount === 0}
                  onClick={handleSaveParsedRows}
                  className="touch-target flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-extrabold text-slate-950 shadow-md transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-4 w-4 stroke-[2.75]" />
                  <span>Sisteme Kaydet ({validPreviewCount})</span>
                </button>
              </div>

              <div className="custom-scroll w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-black/[0.04] text-[11px] uppercase text-[var(--text-muted)] dark:bg-white/[0.04]">
                      <th className="px-2.5 py-2">Durum</th>
                      <th className="px-2.5 py-2">Tarih</th>
                      <th className="px-2.5 py-2">Tür</th>
                      <th className="px-2.5 py-2">Hesap / Kart</th>
                      <th className="px-2.5 py-2">Kategori</th>
                      <th className="px-2.5 py-2 text-right">Tutar</th>
                      <th className="px-2.5 py-2">Son Ödeme</th>
                      <th className="px-2.5 py-2">Açıklama</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {previewRows.map((row) => {
                      if (row.status === 'error' || !row.transaction) {
                        return (
                          <tr
                            key={row.lineNumber}
                            className="bg-red-500/10 text-red-600 dark:text-red-300"
                          >
                            <td className="px-2.5 py-2.5 font-bold">
                              <span className="inline-flex items-center gap-1">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                Hata
                              </span>
                            </td>
                            <td colSpan={7} className="px-2.5 py-2.5">
                              <div className="font-semibold">{row.errorMessage}</div>
                              <div className="mt-0.5 truncate font-mono-num text-[11px] opacity-80">
                                Satır {row.lineNumber}: {row.rawLine}
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <button
                                type="button"
                                onClick={() => handleRemovePreviewRow(row.lineNumber)}
                                aria-label="Satırı kaldır"
                                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-red-500/20"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      const tx = row.transaction;
                      return (
                        <tr
                          key={row.lineNumber}
                          className="transition hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-2.5 py-2.5">
                            {row.status === 'auto' ? (
                              <span
                                title={row.warningMessage}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400"
                              >
                                Oto
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                OK
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-mono-num">
                            {formatDateForDisplay(tx.date, schema.dateFormat)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5">
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                tx.type === 'income'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-red-500/15 text-red-500'
                              }`}
                            >
                              {tx.type === 'income' ? 'Gelir' : 'Gider'}
                            </span>
                          </td>
                          <td className="max-w-[120px] truncate px-2.5 py-2.5 font-medium">
                            {tx.account}
                          </td>
                          <td className="max-w-[130px] truncate px-2.5 py-2.5">{tx.category}</td>
                          <td
                            className={`whitespace-nowrap px-2.5 py-2.5 text-right font-mono-num font-bold ${
                              tx.type === 'income' ? 'text-emerald-500' : 'text-red-500'
                            }`}
                          >
                            {formatCurrency(tx.amount)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-mono-num text-[var(--text-muted)]">
                            {formatDateForDisplay(tx.dueDate, schema.dateFormat)}
                          </td>
                          <td className="max-w-[160px] truncate px-2.5 py-2.5 text-[var(--text-secondary)]">
                            {tx.description}
                          </td>
                          <td className="px-2 py-2">
                            <button
                              type="button"
                              onClick={() => handleRemovePreviewRow(row.lineNumber)}
                              aria-label="Satırı kaldır"
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-500"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : (
        /* CLASSIC MANUAL FORM */
        <form onSubmit={handleManualSubmit} className="app-surface space-y-3.5 rounded-2xl p-4">
          <h2 className="text-base font-bold tracking-tight">Tekil Kayıt Ekle</h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleManualTypeSwitch('expense')}
              className={`touch-target rounded-xl border text-sm font-bold transition ${
                mType === 'expense'
                  ? 'border-red-500 bg-red-500/15 text-red-500'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              Gider
            </button>
            <button
              type="button"
              onClick={() => handleManualTypeSwitch('income')}
              className={`touch-target rounded-xl border text-sm font-bold transition ${
                mType === 'income'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              Gelir
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Tutar (₺) *
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                required
                value={mAmount}
                onChange={(e) => setMAmount(e.target.value)}
                placeholder="Örn. 18500"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base font-semibold outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
              />
            </label>

            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Kategori
              </span>
              <select
                value={
                  activeCategoryOptions.includes(mCategory)
                    ? mCategory
                    : (activeCategoryOptions[0] ?? '')
                }
                onChange={(e) => setMCategory(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base font-medium outline-none focus:border-emerald-500 dark:bg-[#1D2B30]"
              >
                {activeCategoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                İşlem Tarihi *
              </span>
              <input
                type="date"
                required
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
              />
            </label>

            {mType === 'expense' && (
              <label className="block min-w-0">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Son Ödeme Tarihi (Opsiyonel)
                </span>
                <input
                  type="date"
                  value={mDueDate}
                  onChange={(e) => {
                    setMDueDate(e.target.value);
                    if (e.target.value >= getTodayIso()) {
                      setMIsPaid(false);
                    }
                  }}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
                />
              </label>
            )}

            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Kart / Hesap Adı
              </span>
              <input
                type="text"
                value={mAccount}
                onChange={(e) => setMAccount(e.target.value)}
                placeholder="Örn. Yapı Kredi, Garanti, Nakit"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
              />
            </label>

            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Açıklama
              </span>
              <input
                type="text"
                value={mDescription}
                onChange={(e) => setMDescription(e.target.value)}
                placeholder="Kısa not..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-3 py-2.5 text-base outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
              />
            </label>
          </div>

          {mType === 'expense' && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5">
              <span className="text-sm font-semibold">Ödeme yapıldı olarak işaretle</span>
              <input
                type="checkbox"
                checked={mIsPaid}
                onChange={(e) => setMIsPaid(e.target.checked)}
                className="h-5 w-5 accent-emerald-500"
              />
            </label>
          )}

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 shadow-md transition active:scale-[0.98]"
          >
            Kaydı Ekle
          </button>
        </form>
      )}

      {/* FILTERABLE TRANSACTION LIST */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4.5 w-4.5 text-emerald-500" />
            <h2 className="text-base font-bold tracking-tight">
              Kayıtlar ({filteredTransactions.length})
            </h2>
          </div>

          <div className="flex items-center rounded-xl bg-black/10 p-1 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setFilterScope('month')}
              className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition ${
                filterScope === 'month'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {formatMonthLabel(selectedMonth)}
            </button>
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition ${
                filterScope === 'all'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Tümü
            </button>
          </div>
        </div>

        {/* Search & Dropdown Filters */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Açıklama, kart veya kategori ara..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] py-2.5 pl-9 pr-3 text-base outline-none focus:border-emerald-500 dark:bg-white/[0.04]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | TransactionType)}
              aria-label="Tür filtresi"
              className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-2.5 py-2 text-base outline-none dark:bg-[#1D2B30]"
            >
              <option value="all">Tüm Türler</option>
              <option value="income">Gelir</option>
              <option value="expense">Gider</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Kategori filtresi"
              className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-2.5 py-2 text-base outline-none dark:bg-[#1D2B30]"
            >
              <option value="all">Kategoriler</option>
              {allCategoriesInRecords.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              aria-label="Kart/Hesap filtresi"
              className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] px-2.5 py-2 text-base outline-none dark:bg-[#1D2B30]"
            >
              <option value="all">Kart/Hesap</option>
              {allAccountsInRecords.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Transaction Items */}
        {filteredTransactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-8 text-center text-sm text-[var(--text-muted)]">
            Seçili filtrelere uygun kayıt bulunamadı.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-black/[0.02] p-3 dark:bg-white/[0.02]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold">{tx.account}</span>
                    <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] dark:bg-white/10">
                      {tx.category}
                    </span>
                    {tx.type === 'expense' && !tx.isPaid && (
                      <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-500">
                        Bekliyor
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    {tx.description}
                  </p>
                  <p className="mt-0.5 font-mono-num text-[11px] text-[var(--text-muted)]">
                    {formatDateForDisplay(tx.date, schema.dateFormat)}
                    {tx.dueDate
                      ? ` • Son Ödeme: ${formatDateForDisplay(tx.dueDate, schema.dateFormat)}`
                      : ''}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    className={`font-mono-num text-sm font-extrabold ${
                      tx.type === 'income' ? 'text-emerald-500' : 'text-red-500'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingTx({ ...tx })}
                      aria-label="Kaydı düzenle"
                      className="touch-target flex items-center justify-center rounded-xl bg-black/5 text-[var(--text-secondary)] transition hover:text-emerald-500 dark:bg-white/5"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTransaction(tx.id);
                        onShowToast('Kayıt silindi', 'info');
                      }}
                      aria-label="Kaydı sil"
                      className="touch-target flex items-center justify-center rounded-xl bg-red-500/10 text-red-500 transition hover:bg-red-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* EDIT TRANSACTION MODAL */}
      {editingTx && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-xs sm:items-center"
        >
          <form
            onSubmit={saveEditModal}
            className="app-surface max-h-[88dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Kaydı Düzenle</h3>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="touch-target flex items-center justify-center rounded-xl text-[var(--text-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditingTx({
                    ...editingTx,
                    type: 'expense',
                    category: schema.expenseCategories.includes(editingTx.category)
                      ? editingTx.category
                      : (schema.expenseCategories[0] ?? 'Diğer'),
                  })
                }
                className={`touch-target rounded-xl border text-sm font-bold ${
                  editingTx.type === 'expense'
                    ? 'border-red-500 bg-red-500/15 text-red-500'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Gider
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditingTx({
                    ...editingTx,
                    type: 'income',
                    category: schema.incomeCategories.includes(editingTx.category)
                      ? editingTx.category
                      : (schema.incomeCategories[0] ?? 'Maaş'),
                    isPaid: true,
                    dueDate: undefined,
                  })
                }
                className={`touch-target rounded-xl border text-sm font-bold ${
                  editingTx.type === 'income'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Gelir
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Tutar (₺)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  required
                  value={editingTx.amount}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base font-semibold outline-none dark:bg-white/5"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Kategori
                </span>
                <select
                  value={editingTx.category}
                  onChange={(e) => setEditingTx({ ...editingTx, category: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base outline-none dark:bg-[#1D2B30]"
                >
                  {(editingTx.type === 'income'
                    ? schema.incomeCategories
                    : schema.expenseCategories
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  {!(
                    editingTx.type === 'income'
                      ? schema.incomeCategories
                      : schema.expenseCategories
                  ).includes(editingTx.category) && (
                    <option value={editingTx.category}>{editingTx.category}</option>
                  )}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Tarih
                </span>
                <input
                  type="date"
                  required
                  value={editingTx.date}
                  onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base outline-none dark:bg-white/5"
                />
              </label>
              {editingTx.type === 'expense' && (
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Son Ödeme Tarihi
                  </span>
                  <input
                    type="date"
                    value={editingTx.dueDate ?? ''}
                    onChange={(e) =>
                      setEditingTx({ ...editingTx, dueDate: e.target.value || undefined })
                    }
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base outline-none dark:bg-white/5"
                  />
                </label>
              )}
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Hesap / Kart
                </span>
                <input
                  type="text"
                  value={editingTx.account}
                  onChange={(e) => setEditingTx({ ...editingTx, account: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base outline-none dark:bg-white/5"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Açıklama
                </span>
                <input
                  type="text"
                  value={editingTx.description}
                  onChange={(e) => setEditingTx({ ...editingTx, description: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/5 px-3 py-2 text-base outline-none dark:bg-white/5"
                />
              </label>
            </div>

            {editingTx.type === 'expense' && (
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2.5">
                <span className="text-sm font-semibold">Ödendi</span>
                <input
                  type="checkbox"
                  checked={editingTx.isPaid}
                  onChange={(e) => setEditingTx({ ...editingTx, isPaid: e.target.checked })}
                  className="h-5 w-5 accent-emerald-500"
                />
              </label>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="touch-target flex-1 rounded-xl border border-[var(--border-subtle)] text-sm font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="touch-target flex-1 rounded-xl bg-emerald-500 text-sm font-extrabold text-slate-950"
              >
                Değişiklikleri Kaydet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
