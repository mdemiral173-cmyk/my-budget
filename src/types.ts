export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  /** Stored canonically as YYYY-MM-DD for reliable sorting and month grouping */
  date: string;
  type: TransactionType;
  account: string;
  category: string;
  amount: number;
  /** Optional due date stored as YYYY-MM-DD */
  dueDate?: string;
  description: string;
  /** Payment completion flag (relevant for expenses/cards/bills) */
  isPaid: boolean;
  createdAt: string;
}

export type SchemaFieldKey =
  | 'date'
  | 'type'
  | 'account'
  | 'category'
  | 'amount'
  | 'dueDate'
  | 'description';

export interface ParserSchema {
  version: string;
  delimiter: string;
  dateFormat: string;
  fieldsOrder: SchemaFieldKey[];
  types: {
    income: string[];
    expense: string[];
  };
  incomeCategories: string[];
  expenseCategories: string[];
  keywordAutoCategory: Record<string, string[]>;
}

export interface EmergencyFund {
  current: number;
  target: number;
}

export type ThemeMode = 'dark' | 'light';

export type TabId = 'dashboard' | 'input' | 'payments' | 'settings' | 'guide';

export interface AppBackupData {
  appVersion: string;
  exportedAt: string;
  transactions: Transaction[];
  schema: ParserSchema;
  budgets: Record<string, number>;
  emergencyFund: EmergencyFund;
  theme?: ThemeMode;
}

export interface ParsedPreviewRow {
  lineNumber: number;
  rawLine: string;
  status: 'valid' | 'auto' | 'error';
  errorMessage?: string;
  warningMessage?: string;
  transaction?: Omit<Transaction, 'id' | 'createdAt'>;
}

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}
