import type { AppBackupData, EmergencyFund, ParserSchema, SchemaFieldKey, Transaction } from '../types';
import {
  formatCurrency,
  formatDateForDisplay,
  formatMonthLabel,
  getDaysRemaining,
  getMonthKey,
} from './formatters';
import { validateParserSchema } from './parser';

const FIELD_LABELS_TR: Record<SchemaFieldKey, string> = {
  date: 'Tarih',
  type: 'Gelir veya Gider',
  account: 'Hesap/Kart Adı',
  category: 'Kategori',
  amount: 'Tutar',
  dueDate: 'Son Ödeme Tarihi (yoksa -)',
  description: 'Kısa Açıklama',
};

/**
 * Dual-layer clipboard copy for Samsung Internet, Chrome, and Xiaomi Mi Browser/WebView
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to hidden textarea + execCommand
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Triggers native Downloads save inside Android APK (MediaStore.Downloads)
 * or standard Blob + URL.createObjectURL download in web browsers.
 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): boolean {
  try {
    const win = window as unknown as {
      AndroidDownloader?: {
        saveFile: (name: string, data: string, mime: string) => boolean;
      };
    };
    if (win.AndroidDownloader && typeof win.AndroidDownloader.saveFile === 'function') {
      const saved = win.AndroidDownloader.saveFile(filename, content, mimeType.split(';')[0]);
      if (saved) return true;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    }, 500);
    return true;
  } catch {
    return false;
  }
}

/**
 * Dynamically generates the Tab 5 AI Guide Prompt reflecting the active ParserSchema
 */
export function generateAiGuidePrompt(schema: ParserSchema): string {
  const sep = ` ${schema.delimiter} `;
  const datePlaceholder = schema.dateFormat
    .replace('DD', 'GG')
    .replace('MM', 'AA')
    .replace('YYYY', 'YYYY');

  const formatLine = schema.fieldsOrder
    .map((key) => (key === 'date' ? datePlaceholder : FIELD_LABELS_TR[key]))
    .join(sep);

  const sampleDate1 = formatDateForDisplay('2026-12-16', schema.dateFormat);
  const sampleDue1 = formatDateForDisplay('2026-12-26', schema.dateFormat);
  const sampleDate2 = formatDateForDisplay('2026-12-15', schema.dateFormat);
  const sampleDate3 = formatDateForDisplay('2026-12-18', schema.dateFormat);

  const buildExample = (values: Record<SchemaFieldKey, string>) =>
    schema.fieldsOrder.map((k) => values[k]).join(sep);

  const firstIncomeType = schema.types.income[0] ?? 'Gelir';
  const firstExpenseType = schema.types.expense[0] ?? 'Gider';
  const firstIncomeCat = schema.incomeCategories[0] ?? 'Maaş';
  const ccCat =
    schema.expenseCategories.find((c) => c.toLocaleLowerCase('tr-TR').includes('kredi')) ??
    schema.expenseCategories[0] ??
    'Kredi Kartı Ekstresi';
  const socialCat =
    schema.expenseCategories.find((c) => c.toLocaleLowerCase('tr-TR').includes('sosyal')) ??
    schema.expenseCategories[Math.min(2, schema.expenseCategories.length - 1)] ??
    'Sosyal Etkinlikler';

  const ex1 = buildExample({
    date: sampleDate1,
    type: firstExpenseType,
    account: 'Yapı Kredi',
    category: ccCat,
    amount: '18500',
    dueDate: sampleDue1,
    description: 'Aralık Ekstresi',
  });

  const ex2 = buildExample({
    date: sampleDate2,
    type: firstIncomeType,
    account: 'Banka',
    category: firstIncomeCat,
    amount: '85000',
    dueDate: '-',
    description: 'Aralık Maaşı',
  });

  const ex3 = buildExample({
    date: sampleDate3,
    type: firstExpenseType,
    account: 'Garanti',
    category: socialCat,
    amount: '2400',
    dueDate: '-',
    description: 'Tiyatro ve akşam yemeği',
  });

  const formattedExpenseCats = schema.expenseCategories
    .map((cat) => {
      if (cat === 'Sosyal Etkinlikler') {
        return `${cat} (tatil, konser, tiyatro, eğlence)`;
      }
      return cat;
    })
    .join(', ');

  return `Sen benim My Budget (Kişisel Gelir-Gider ve Kredi Kartı Takip Uygulamam) uygulamasının resmi veri hazırlama, kullanım rehberliği ve finansal yorumlama asistanısın.

Görevlerin:
1. Veri Dönüştürme (Metin veya PDF Ekstre): Sana düz metinle harcamalarımı söylediğimde veya kredi kartı ekstremi PDF olarak yüklediğimde, harcamaları aşağıdaki My Budget uygulama formatına çevir ve sadece kopyalanabilir bir kod bloğu içinde ver.
2. Kategorizasyon: Ekstre kalemlerini aktif kategorilere ayır:
   - Gelir: ${schema.incomeCategories.join(', ')}
   - Gider: ${formattedExpenseCats}
3. Çıktı Formatı (Her satır 1 kayıt, ayırıcı \`${schema.delimiter}\`, tarih formatı \`${schema.dateFormat}\`):
   \`${formatLine}\`
   Örnek:
   \`${ex1}\`
   \`${ex2}\`
   \`${ex3}\`
4. Export Yorumlama: Sana My Budget uygulamasından dışa aktardığım (export) raporu yapıştırdığımda; aylık tasarruf oranımı, en çok artan gider kategorilerimi, yaklaşan kredi kartı yükümü ve bütçe optimizasyonu önerilerini analiz et.
5. Şema Güncelleme: Senden yeni bir kategori veya yeni bir veri giriş formatı istersem, My Budget uygulamasının "Ayarlar > Dinamik Şema" bölümüne yapıştırabileceğim güncel JSON şemasını üret.
6. Uygulama Desteği: My Budget uygulamasını nasıl kullanacağımı, toplu veri girişini veya export/import adımlarını sorarsam bana adım adım rehberlik et.`;
}

/**
 * Generates clean Markdown/text report ready for AI analysis
 */
export function generateAiAnalysisReport(
  transactions: Transaction[],
  budgets: Record<string, number>,
  emergencyFund: EmergencyFund,
  schema: ParserSchema
): string {
  const byMonth = new Map<string, Transaction[]>();
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  for (const tx of sorted) {
    const mk = getMonthKey(tx.date);
    const list = byMonth.get(mk) ?? [];
    list.push(tx);
    byMonth.set(mk, list);
  }

  const months = Array.from(byMonth.keys()).sort();
  const lines: string[] = [];

  lines.push('# MY BUDGET — KİŞİSEL FİNANS & NAKİT AKIŞI RAPORU');
  lines.push(`Rapor Tarihi: ${formatDateForDisplay(new Date().toISOString().slice(0, 10), schema.dateFormat)}`);
  lines.push(`Toplam Kayıt Sayısı: ${transactions.length}`);
  lines.push(
    `Acil Durum Fonu: ${formatCurrency(emergencyFund.current)} / ${formatCurrency(emergencyFund.target)} (%${
      emergencyFund.target > 0 ? Math.round((emergencyFund.current / emergencyFund.target) * 100) : 0
    })`
  );
  lines.push('');

  lines.push('## AYLIK ÖZETLER VE KATEGORİ DAĞILIMI');
  if (months.length === 0) {
    lines.push('Henüz kayıt bulunmamaktadır.');
  }

  for (const mk of months) {
    const monthTxs = byMonth.get(mk) ?? [];
    const totalIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const net = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? ((net / totalIncome) * 100).toFixed(1) : '0.0';

    lines.push(`### ${formatMonthLabel(mk)}`);
    lines.push(`- Toplam Gelir: ${formatCurrency(totalIncome)}`);
    lines.push(`- Toplam Gider: ${formatCurrency(totalExpense)}`);
    lines.push(`- Net Bakiye (Tasarruf): ${formatCurrency(net)} (Tasarruf Oranı: %${savingsRate})`);

    const catTotals = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.type === 'expense') {
        catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount);
      }
    }

    if (catTotals.size > 0) {
      lines.push('- Gider Dağılımı:');
      const sortedCats = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]);
      for (const [cat, amt] of sortedCats) {
        const share = totalIncome > 0 ? `Gelirin %${((amt / totalIncome) * 100).toFixed(1)}'i` : '';
        const limit = budgets[cat];
        const budgetInfo = limit ? ` | Limit: ${formatCurrency(limit)}` : '';
        lines.push(`  * ${cat}: ${formatCurrency(amt)} ${share ? `(${share})` : ''}${budgetInfo}`);
      }
    }
    lines.push('');
  }

  const pendingPayments = sorted.filter((t) => t.type === 'expense' && !t.isPaid);
  lines.push('## BEKLEYEN ÖDEMELER VE KREDİ KARTLARI');
  if (pendingPayments.length === 0) {
    lines.push('Bekleyen ödenmemiş kayıt bulunmuyor.');
  } else {
    for (const tx of pendingPayments) {
      const rem = getDaysRemaining(tx.dueDate);
      const remStr =
        rem === null
          ? 'Son ödeme tarihi yok'
          : rem < 0
            ? `${Math.abs(rem)} gün gecikmiş`
            : rem === 0
              ? 'Bugün son gün'
              : `${rem} gün kaldı`;
      lines.push(
        `- ${tx.account} | ${tx.category} | ${formatCurrency(tx.amount)} | Son Ödeme: ${formatDateForDisplay(
          tx.dueDate,
          schema.dateFormat
        )} (${remStr}) | ${tx.description}`
      );
    }
  }
  lines.push('');

  lines.push('## DETAYLI KAYIT LİSTESİ');
  const sep = ` ${schema.delimiter} `;
  for (const tx of sorted) {
    const typeLabel = tx.type === 'income' ? 'Gelir' : 'Gider';
    const statusLabel = tx.type === 'income' ? 'Tahsil' : tx.isPaid ? 'Ödendi' : 'Bekliyor';
    lines.push(
      [
        formatDateForDisplay(tx.date, schema.dateFormat),
        typeLabel,
        tx.account,
        tx.category,
        `${tx.amount}`,
        formatDateForDisplay(tx.dueDate, schema.dateFormat),
        `${tx.description} [${statusLabel}]`,
      ].join(sep)
    );
  }

  return lines.join('\n');
}

/**
 * Parses and validates full JSON backup for Import
 */
export function parseBackupJson(rawText: string): {
  valid: boolean;
  data?: AppBackupData;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'Geçersiz JSON formatı. Lütfen yedek metnini kontrol edin.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Yedek verisi geçerli bir nesne olmalıdır.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.transactions)) {
    return { valid: false, error: 'Yedek dosyasında "transactions" listesi bulunamadı.' };
  }

  const transactions: Transaction[] = [];
  for (const item of obj.transactions) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Record<string, unknown>;
    if (
      typeof t.date !== 'string' ||
      (t.type !== 'income' && t.type !== 'expense') ||
      typeof t.amount !== 'number' ||
      !Number.isFinite(t.amount)
    ) {
      continue;
    }
    transactions.push({
      id: typeof t.id === 'string' ? t.id : crypto.randomUUID(),
      date: t.date,
      type: t.type,
      account: typeof t.account === 'string' ? t.account : 'Genel Hesap',
      category: typeof t.category === 'string' ? t.category : 'Diğer',
      amount: Math.abs(t.amount),
      dueDate: typeof t.dueDate === 'string' && t.dueDate ? t.dueDate : undefined,
      description: typeof t.description === 'string' ? t.description : '',
      isPaid: typeof t.isPaid === 'boolean' ? t.isPaid : t.type === 'income',
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
    });
  }

  let validatedSchema: ParserSchema | undefined;
  if (obj.schema) {
    const schemaCheck = validateParserSchema(obj.schema);
    if (schemaCheck.valid && schemaCheck.schema) {
      validatedSchema = schemaCheck.schema;
    }
  }

  const budgets: Record<string, number> = {};
  if (obj.budgets && typeof obj.budgets === 'object' && !Array.isArray(obj.budgets)) {
    for (const [k, v] of Object.entries(obj.budgets as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        budgets[k] = v;
      }
    }
  }

  const efRaw = obj.emergencyFund as Record<string, unknown> | undefined;
  const emergencyFund: EmergencyFund = {
    current:
      efRaw && typeof efRaw.current === 'number' && Number.isFinite(efRaw.current)
        ? Math.max(0, efRaw.current)
        : 0,
    target:
      efRaw && typeof efRaw.target === 'number' && Number.isFinite(efRaw.target)
        ? Math.max(0, efRaw.target)
        : 100000,
  };

  return {
    valid: true,
    data: {
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : '1.0',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      transactions,
      schema: validatedSchema as ParserSchema,
      budgets,
      emergencyFund,
      theme: obj.theme === 'light' || obj.theme === 'dark' ? obj.theme : undefined,
    },
  };
}
