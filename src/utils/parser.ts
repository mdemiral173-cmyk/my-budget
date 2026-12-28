import type {
  ParsedPreviewRow,
  ParserSchema,
  SchemaFieldKey,
  TransactionType,
} from '../types';
import { getTodayIso } from './formatters';

const VALID_FIELD_KEYS: SchemaFieldKey[] = [
  'date',
  'type',
  'account',
  'category',
  'amount',
  'dueDate',
  'description',
];

const TR_MONTH_MAP: Record<string, number> = {
  ocak: 1,
  oca: 1,
  şubat: 2,
  subat: 2,
  şub: 2,
  sub: 2,
  mart: 3,
  mar: 3,
  nisan: 4,
  nis: 4,
  mayıs: 5,
  mayis: 5,
  may: 5,
  haziran: 6,
  haz: 6,
  temmuz: 7,
  tem: 7,
  ağustos: 8,
  agustos: 8,
  ağu: 8,
  agu: 8,
  eylül: 9,
  eylul: 9,
  eyl: 9,
  ekim: 10,
  eki: 10,
  kasım: 11,
  kasim: 11,
  kas: 11,
  aralık: 12,
  aralik: 12,
  ara: 12,
};

const KNOWN_ACCOUNTS = [
  'Yapı Kredi',
  'Garanti BBVA',
  'Garanti Bonus',
  'Garanti',
  'Akbank',
  'İş Bankası',
  'Is Bankasi',
  'Ziraat Bankası',
  'Ziraat',
  'QNB Finansbank',
  'QNB',
  'Finansbank',
  'Enpara',
  'VakıfBank',
  'Vakıfbank',
  'Halkbank',
  'DenizBank',
  'Denizbank',
  'TEB',
  'ING',
  'Kuveyt Türk',
  'Papara',
  'Nakit',
  'Banka',
];

function trLower(str: string): string {
  return str.toLocaleLowerCase('tr-TR').trim();
}

/**
 * Validates user-edited JSON schema before applying
 */
export function validateParserSchema(input: unknown): {
  valid: boolean;
  schema?: ParserSchema;
  error?: string;
} {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Şema geçerli bir JSON nesnesi olmalıdır.' };
  }

  const obj = input as Record<string, unknown>;

  if (typeof obj.delimiter !== 'string' || obj.delimiter.length === 0) {
    return { valid: false, error: '"delimiter" boş olmayan bir metin (ör. "|", ";", ",") olmalıdır.' };
  }

  if (typeof obj.dateFormat !== 'string' || obj.dateFormat.length < 6) {
    return { valid: false, error: '"dateFormat" geçerli bir tarih formatı (ör. "DD.MM.YYYY") olmalıdır.' };
  }

  if (!Array.isArray(obj.fieldsOrder) || obj.fieldsOrder.length < 3) {
    return { valid: false, error: '"fieldsOrder" en az 3 alan içeren bir dizi olmalıdır.' };
  }

  const invalidFields = obj.fieldsOrder.filter(
    (f) => typeof f !== 'string' || !VALID_FIELD_KEYS.includes(f as SchemaFieldKey)
  );
  if (invalidFields.length > 0) {
    return {
      valid: false,
      error: `"fieldsOrder" geçersiz alan içeriyor: ${invalidFields.join(', ')}. İzin verilenler: ${VALID_FIELD_KEYS.join(', ')}`,
    };
  }

  if (!obj.fieldsOrder.includes('amount')) {
    return { valid: false, error: '"fieldsOrder" mutlaka "amount" alanını içermelidir.' };
  }

  const types = obj.types as Record<string, unknown> | undefined;
  if (!types || !Array.isArray(types.income) || !Array.isArray(types.expense)) {
    return { valid: false, error: '"types.income" ve "types.expense" dizileri tanımlı olmalıdır.' };
  }

  if (!Array.isArray(obj.incomeCategories) || obj.incomeCategories.length === 0) {
    return { valid: false, error: '"incomeCategories" en az bir gelir kategorisi içermelidir.' };
  }

  if (!Array.isArray(obj.expenseCategories) || obj.expenseCategories.length === 0) {
    return { valid: false, error: '"expenseCategories" en az bir gider kategorisi içermelidir.' };
  }

  const rawKeywords = obj.keywordAutoCategory;
  const keywordAutoCategory: Record<string, string[]> = {};
  if (rawKeywords && typeof rawKeywords === 'object' && !Array.isArray(rawKeywords)) {
    for (const [cat, words] of Object.entries(rawKeywords as Record<string, unknown>)) {
      if (Array.isArray(words)) {
        keywordAutoCategory[cat] = words.map((w) => String(w).trim()).filter(Boolean);
      }
    }
  }

  const schema: ParserSchema = {
    version: typeof obj.version === 'string' ? obj.version : '1.0',
    delimiter: obj.delimiter,
    dateFormat: obj.dateFormat,
    fieldsOrder: obj.fieldsOrder as SchemaFieldKey[],
    types: {
      income: types.income.map((s) => String(s).trim()).filter(Boolean),
      expense: types.expense.map((s) => String(s).trim()).filter(Boolean),
    },
    incomeCategories: obj.incomeCategories.map((s) => String(s).trim()).filter(Boolean),
    expenseCategories: obj.expenseCategories.map((s) => String(s).trim()).filter(Boolean),
    keywordAutoCategory,
  };

  return { valid: true, schema };
}

/**
 * Cleans Turkish / international currency strings:
 * "18.500,75 TL" -> 18500.75
 * "18.500 ₺" -> 18500
 * "18,500.50" -> 18500.5
 * "2400" -> 2400
 */
export function parseAmountValue(raw: string): number | null {
  if (!raw) return null;
  let cleaned = raw
    .replace(/(?:TRY|TL|₺|\$|€)/gi, '')
    .replace(/\s+/g, '')
    .replace(/[^\d.,-]/g, '');

  if (!cleaned) return null;

  const isNegative = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');
  if (!cleaned) return null;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  if (hasDot && hasComma) {
    // Whichever appears last is the decimal separator
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // Turkish format: 18.500,75
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 18,500.75
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    // If multiple dots or trailing group of 3 digits (e.g. 18.500 or 1.250.000), dots are thousand separators
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return isNegative ? Math.abs(num) : Math.round(num * 100) / 100;
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Parses a date string according to schema.dateFormat with smart fallbacks
 */
export function parseDateWithFormat(raw: string, dateFormat = 'DD.MM.YYYY'): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trLower(trimmed) === 'yok' || trLower(trimmed) === 'none') {
    return null;
  }

  // 1. Check YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD first
  const isoLike = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/.exec(trimmed);
  if (isoLike) {
    return toIsoDate(Number(isoLike[1]), Number(isoLike[2]), Number(isoLike[3]));
  }

  // 2. Numeric 3-part date with format awareness (DD.MM.YYYY vs MM/DD/YYYY)
  const dmyLike = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(trimmed);
  if (dmyLike) {
    let year = Number(dmyLike[3]);
    if (year < 100) year += 2000;
    const first = Number(dmyLike[1]);
    const second = Number(dmyLike[2]);
    const fmtUpper = dateFormat.toUpperCase();
    if (fmtUpper.startsWith('MM')) {
      return toIsoDate(year, first, second) ?? toIsoDate(year, second, first);
    }
    return toIsoDate(year, second, first) ?? toIsoDate(year, first, second);
  }

  // 3. Turkish text date: "16 Aralık 2026" or "16 Aralık"
  const textDate = /^(\d{1,2})\s+([a-zA-ZçğıöşüÇĞİÖŞÜ]+)(?:\s+(\d{4}))?$/i.exec(trimmed);
  if (textDate) {
    const day = Number(textDate[1]);
    const month = TR_MONTH_MAP[trLower(textDate[2])];
    const year = textDate[3] ? Number(textDate[3]) : new Date().getFullYear();
    if (month) {
      return toIsoDate(year, month, day);
    }
  }

  return null;
}

/**
 * Matches a type string against schema.types.income / expense
 */
function resolveTransactionType(rawType: string, schema: ParserSchema): TransactionType | null {
  const lower = trLower(rawType);
  if (!lower) return null;

  for (const token of schema.types.income) {
    if (trLower(token) === lower) return 'income';
  }
  for (const token of schema.types.expense) {
    if (trLower(token) === lower) return 'expense';
  }

  // Partial contains fallback
  for (const token of schema.types.income) {
    const t = trLower(token);
    if (t && (lower.includes(t) || t.includes(lower))) return 'income';
  }
  for (const token of schema.types.expense) {
    const t = trLower(token);
    if (t && (lower.includes(t) || t.includes(lower))) return 'expense';
  }

  if (lower === 'income' || lower === '+') return 'income';
  if (lower === 'expense' || lower === '-') return 'expense';
  return null;
}

/**
 * Auto-detects category from text using schema.keywordAutoCategory
 */
export function matchKeywordCategory(
  text: string,
  schema: ParserSchema
): { category: string; inferredType?: TransactionType } | null {
  const lower = trLower(text);
  if (!lower) return null;

  // Check explicit credit card statement hints first if category exists
  for (const [category, keywords] of Object.entries(schema.keywordAutoCategory)) {
    for (const kw of keywords) {
      const normalizedKw = trLower(kw);
      if (normalizedKw && lower.includes(normalizedKw)) {
        const isIncomeCat = schema.incomeCategories.some((c) => trLower(c) === trLower(category));
        return {
          category,
          inferredType: isIncomeCat ? 'income' : 'expense',
        };
      }
    }
  }

  // Also check if any category name itself appears directly in text
  for (const cat of schema.incomeCategories) {
    if (lower.includes(trLower(cat))) {
      return { category: cat, inferredType: 'income' };
    }
  }
  for (const cat of schema.expenseCategories) {
    if (lower.includes(trLower(cat))) {
      return { category: cat, inferredType: 'expense' };
    }
  }

  if (lower.includes('kredi kart') || lower.includes('ekstre')) {
    const ccCat =
      schema.expenseCategories.find((c) => trLower(c).includes('kredi kart')) ??
      schema.expenseCategories[0] ??
      'Kredi Kartı Ekstresi';
    return { category: ccCat, inferredType: 'expense' };
  }

  return null;
}

function normalizeCategory(
  rawCategory: string,
  type: TransactionType,
  fallbackText: string,
  schema: ParserSchema
): string {
  const list = type === 'income' ? schema.incomeCategories : schema.expenseCategories;
  const trimmed = rawCategory.trim();

  if (trimmed && trimmed !== '-') {
    const exact = list.find((c) => trLower(c) === trLower(trimmed));
    if (exact) return exact;

    const partial = list.find(
      (c) => trLower(c).includes(trLower(trimmed)) || trLower(trimmed).includes(trLower(c))
    );
    if (partial) return partial;

    // Preserve user-supplied category string if explicitly provided
    return trimmed;
  }

  const matched = matchKeywordCategory(fallbackText, schema);
  if (matched) return matched.category;

  return type === 'income'
    ? (schema.incomeCategories[schema.incomeCategories.length - 1] ?? 'Diğer Gelir')
    : (schema.expenseCategories[schema.expenseCategories.length - 1] ?? 'Diğer');
}

/**
 * Fallback flexible parser for free-text Turkish sentences like:
 * "16 Aralık 2026 Yapı Kredi kredi kartı son ödeme 26.12.2026 tutar 18500"
 */
function parseFreeTextLine(
  line: string,
  lineNumber: number,
  schema: ParserSchema
): ParsedPreviewRow {
  let working = line.trim();
  const todayIso = getTodayIso();

  // 1. Extract due date if preceded by "son ödeme", "vade", "son gün"
  let dueDate: string | undefined;
  const dueRegex =
    /(?:son\s*ödeme(?:\s*tarihi)?|vade(?:\s*tarihi)?|son\s*gün)\s*[:=-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}\s+[a-zA-ZçğıöşüÇĞİÖŞÜ]+(?:\s+\d{4})?)/i;
  const dueMatch = dueRegex.exec(working);
  if (dueMatch) {
    const parsedDue = parseDateWithFormat(dueMatch[1], schema.dateFormat);
    if (parsedDue) {
      dueDate = parsedDue;
      working = working.replace(dueMatch[0], ' ');
    }
  }

  // 2. Extract transaction date (numeric or Turkish month name)
  let date: string | null = null;
  const numericDateRegex = /\b(\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\b/;
  const trTextDateRegex = /\b(\d{1,2})\s+([a-zA-ZçğıöşüÇĞİÖŞÜ]+)(?:\s+(\d{4}))?\b/gi;

  const numDateMatch = numericDateRegex.exec(working);
  if (numDateMatch) {
    date = parseDateWithFormat(numDateMatch[1], schema.dateFormat);
    if (date) {
      working = working.replace(numDateMatch[0], ' ');
    }
  }

  if (!date) {
    let m: RegExpExecArray | null;
    while ((m = trTextDateRegex.exec(working)) !== null) {
      if (TR_MONTH_MAP[trLower(m[2])]) {
        date = parseDateWithFormat(m[0], schema.dateFormat);
        if (date) {
          working = working.replace(m[0], ' ');
          break;
        }
      }
    }
  }

  // 3. Extract amount
  let amount: number | null = null;
  const explicitAmountRegex =
    /(?:tutar|ücret|bedel|miktar|toplam)\s*[:=-]?\s*([\d.,]+(?:\s*(?:TL|₺|TRY))?)/i;
  const currencyAmountRegex = /(?:₺\s*([\d.,]+)|([\d.,]+)\s*(?:TL|₺|TRY))\b/i;

  const explicitAmtMatch = explicitAmountRegex.exec(working);
  if (explicitAmtMatch) {
    amount = parseAmountValue(explicitAmtMatch[1]);
    if (amount !== null) {
      working = working.replace(explicitAmtMatch[0], ' ');
    }
  }

  if (amount === null) {
    const currMatch = currencyAmountRegex.exec(working);
    if (currMatch) {
      amount = parseAmountValue(currMatch[1] || currMatch[2]);
      if (amount !== null) {
        working = working.replace(currMatch[0], ' ');
      }
    }
  }

  if (amount === null) {
    // Last standalone number in the remaining text
    const numberMatches = [...working.matchAll(/\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\b/g)];
    if (numberMatches.length > 0) {
      const candidate = numberMatches[numberMatches.length - 1];
      amount = parseAmountValue(candidate[1]);
      if (amount !== null) {
        working = working.replace(candidate[0], ' ');
      }
    }
  }

  if (amount === null) {
    return {
      lineNumber,
      rawLine: line,
      status: 'error',
      errorMessage: 'Geçerli bir tutar bulunamadı.',
    };
  }

  // 4. Detect account/bank
  let account = 'Genel Hesap';
  const lineLower = trLower(line);
  for (const bank of KNOWN_ACCOUNTS) {
    if (lineLower.includes(trLower(bank))) {
      account = bank;
      break;
    }
  }

  // 5. Detect category & type via schema keywords + types
  const kwMatch = matchKeywordCategory(line, schema);
  let type: TransactionType = kwMatch?.inferredType ?? 'expense';

  for (const incTok of schema.types.income) {
    const t = trLower(incTok);
    if (t && lineLower.includes(t)) {
      type = 'income';
      break;
    }
  }
  for (const expTok of schema.types.expense) {
    const t = trLower(expTok);
    if (t && lineLower.includes(t)) {
      // Explicit expense keyword overrides unless income keyword was stronger like maaş
      if (!lineLower.includes('maaş') && !lineLower.includes('gelir') && !lineLower.includes('nema')) {
        type = 'expense';
      }
    }
  }

  const category = normalizeCategory(kwMatch?.category ?? '', type, line, schema);
  const finalDate = date ?? todayIso;
  const cleanDescription = working.replace(/\s+/g, ' ').trim() || line.trim();
  const isPaid = type === 'income' ? true : !(dueDate && dueDate >= todayIso);

  return {
    lineNumber,
    rawLine: line,
    status: 'auto',
    warningMessage: date
      ? 'Serbest metin otomatik çözümlendi'
      : 'Tarih belirtilmediği için bugünün tarihi atandı',
    transaction: {
      date: finalDate,
      type,
      account,
      category,
      amount,
      dueDate,
      description: cleanDescription,
      isPaid,
    },
  };
}

/**
 * Main dynamic bulk text parser driven entirely by the active ParserSchema
 */
export function parseBulkInput(rawText: string, schema: ParserSchema): ParsedPreviewRow[] {
  const lines = rawText.split(/\r?\n/);
  const results: ParsedPreviewRow[] = [];
  const todayIso = getTodayIso();

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    const lineNumber = idx + 1;

    // Skip empty lines and markdown code fences or table header dividers
    if (!line || line.startsWith('```') || /^[-|: ]+$/.test(line)) {
      return;
    }

    // Skip obvious template header line if user pasted it by mistake
    const lower = trLower(line);
    if (
      (lower.includes('gg.aa.yyyy') || lower.includes('tarih')) &&
      lower.includes('kategori') &&
      lower.includes('tutar')
    ) {
      return;
    }

    const parts = line.split(schema.delimiter).map((p) => p.trim());

    // If line does not match structured delimiter format (fewer than 3 columns), run flexible free-text fallback
    if (parts.length < 3) {
      results.push(parseFreeTextLine(line, lineNumber, schema));
      return;
    }

    const fieldMap: Partial<Record<SchemaFieldKey, string>> = {};
    schema.fieldsOrder.forEach((fieldKey, fieldIdx) => {
      if (fieldIdx === schema.fieldsOrder.length - 1 && parts.length > schema.fieldsOrder.length) {
        // Join any extra trailing delimiter segments into the final field (typically description)
        fieldMap[fieldKey] = parts.slice(fieldIdx).join(` ${schema.delimiter} `).trim();
      } else {
        fieldMap[fieldKey] = parts[fieldIdx] ?? '';
      }
    });

    const rawDate = fieldMap.date ?? '';
    const parsedDate = parseDateWithFormat(rawDate, schema.dateFormat);
    if (!parsedDate) {
      results.push({
        lineNumber,
        rawLine: line,
        status: 'error',
        errorMessage: `Geçersiz tarih ("${rawDate || 'boş'}"). Beklenen format: ${schema.dateFormat}`,
      });
      return;
    }

    const rawAmount = fieldMap.amount ?? '';
    const parsedAmount = parseAmountValue(rawAmount);
    if (parsedAmount === null) {
      results.push({
        lineNumber,
        rawLine: line,
        status: 'error',
        errorMessage: `Geçersiz tutar ("${rawAmount || 'boş'}").`,
      });
      return;
    }

    const rawType = fieldMap.type ?? '';
    const rawCategory = fieldMap.category ?? '';
    const rawAccount = fieldMap.account ?? '';
    const rawDescription = fieldMap.description ?? '';
    const rawDueDate = fieldMap.dueDate ?? '';

    const combinedContext = `${rawAccount} ${rawCategory} ${rawDescription}`;
    let resolvedType = resolveTransactionType(rawType, schema);
    if (!resolvedType) {
      const catIsIncome = schema.incomeCategories.some((c) => trLower(c) === trLower(rawCategory));
      const catIsExpense = schema.expenseCategories.some((c) => trLower(c) === trLower(rawCategory));
      if (catIsIncome) resolvedType = 'income';
      else if (catIsExpense) resolvedType = 'expense';
      else {
        const kw = matchKeywordCategory(combinedContext, schema);
        resolvedType = kw?.inferredType ?? 'expense';
      }
    }

    const category = normalizeCategory(rawCategory, resolvedType, combinedContext, schema);
    const parsedDueDate = parseDateWithFormat(rawDueDate, schema.dateFormat) ?? undefined;
    const account = rawAccount && rawAccount !== '-' ? rawAccount : 'Genel Hesap';
    const description =
      rawDescription && rawDescription !== '-' ? rawDescription : `${account} - ${category}`;

    const isPaid =
      resolvedType === 'income' ? true : !(parsedDueDate && parsedDueDate >= todayIso);

    results.push({
      lineNumber,
      rawLine: line,
      status: 'valid',
      transaction: {
        date: parsedDate,
        type: resolvedType,
        account,
        category,
        amount: parsedAmount,
        dueDate: parsedDueDate,
        description,
        isPaid,
      },
    });
  });

  return results;
}
