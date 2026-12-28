import { useCallback, useEffect, useState } from 'react';
import {
  createSeedTransactions,
  DEFAULT_BUDGETS,
  DEFAULT_EMERGENCY_FUND,
  DEFAULT_PARSER_SCHEMA,
} from '../data/defaults';
import type {
  AppBackupData,
  EmergencyFund,
  ParserSchema,
  ThemeMode,
  Transaction,
} from '../types';
import { getTodayIso } from '../utils/formatters';

const STORAGE_KEYS = {
  transactions: 'nakitakis_transactions_v1',
  schema: 'nakitakis_schema_v1',
  budgets: 'nakitakis_budgets_v1',
  emergencyFund: 'nakitakis_emergency_fund_v1',
  theme: 'nakitakis_theme_v1',
  devMode: 'my_budget_dev_mode',
} as const;

function readJsonStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export function useFinanceStore() {
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    readJsonStorage(STORAGE_KEYS.transactions, createSeedTransactions)
  );

  const [schema, setSchema] = useState<ParserSchema>(() =>
    readJsonStorage(STORAGE_KEYS.schema, () => DEFAULT_PARSER_SCHEMA)
  );

  const [budgets, setBudgets] = useState<Record<string, number>>(() =>
    readJsonStorage(STORAGE_KEYS.budgets, () => ({ ...DEFAULT_BUDGETS }))
  );

  const [emergencyFund, setEmergencyFund] = useState<EmergencyFund>(() =>
    readJsonStorage(STORAGE_KEYS.emergencyFund, () => ({ ...DEFAULT_EMERGENCY_FUND }))
  );

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [devMode, setDevMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.devMode) === 'true';
    } catch {
      return false;
    }
  });

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayIso().slice(0, 7));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.devMode, devMode ? 'true' : 'false');
    } catch {
      // Ignore
    }
  }, [devMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.schema, JSON.stringify(schema));
    } catch {
      // Ignore
    }
  }, [schema]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
    } catch {
      // Ignore
    }
  }, [budgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.emergencyFund, JSON.stringify(emergencyFund));
    } catch {
      // Ignore
    }
  }, [emergencyFund]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore
    }
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0F171A');
    } else {
      root.classList.remove('dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#F3F6F5');
    }
  }, [theme]);

  const addTransactions = useCallback((items: Omit<Transaction, 'id' | 'createdAt'>[]) => {
    const now = new Date().toISOString();
    const created: Transaction[] = items.map((item) => ({
      ...item,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt: now,
    }));
    setTransactions((prev) => [...created, ...prev]);
    return created.length;
  }, []);

  const updateTransaction = useCallback((id: string, patch: Partial<Omit<Transaction, 'id'>>) => {
    setTransactions((prev) => prev.map((tx) => (tx.id === id ? { ...tx, ...patch } : tx)));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  }, []);

  const togglePaid = useCallback((id: string) => {
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === id ? { ...tx, isPaid: !tx.isPaid } : tx))
    );
  }, []);

  const updateBudget = useCallback((category: string, limit: number) => {
    setBudgets((prev) => ({
      ...prev,
      [category]: Math.max(0, limit),
    }));
  }, []);

  const updateEmergencyFund = useCallback((fund: EmergencyFund) => {
    setEmergencyFund({
      current: Math.max(0, fund.current),
      target: Math.max(0, fund.target),
    });
  }, []);

  const updateSchema = useCallback((nextSchema: ParserSchema) => {
    setSchema(nextSchema);
    // Ensure new expense categories have an entry in budgets (default 0 if unset)
    setBudgets((prev) => {
      const next = { ...prev };
      for (const cat of nextSchema.expenseCategories) {
        if (next[cat] === undefined) {
          next[cat] = DEFAULT_BUDGETS[cat] ?? 5000;
        }
      }
      return next;
    });
  }, []);

  const resetSchemaToDefault = useCallback(() => {
    setSchema(DEFAULT_PARSER_SCHEMA);
  }, []);

  const createBackupPayload = useCallback((): AppBackupData => {
    return {
      appVersion: '1.0',
      exportedAt: new Date().toISOString(),
      transactions,
      schema,
      budgets,
      emergencyFund,
      theme,
    };
  }, [transactions, schema, budgets, emergencyFund, theme]);

  const restoreFromBackup = useCallback((backup: AppBackupData) => {
    setTransactions(backup.transactions);
    if (backup.schema) {
      setSchema(backup.schema);
    }
    if (backup.budgets && Object.keys(backup.budgets).length > 0) {
      setBudgets(backup.budgets);
    }
    if (backup.emergencyFund) {
      setEmergencyFund(backup.emergencyFund);
    }
    if (backup.theme) {
      setTheme(backup.theme);
    }
  }, []);

  const clearAllData = useCallback(() => {
    setTransactions([]);
    setBudgets({});
    setEmergencyFund({ current: 0, target: 100000 });
  }, []);

  const loadSeedData = useCallback(() => {
    setTransactions(createSeedTransactions());
    setSchema(DEFAULT_PARSER_SCHEMA);
    setBudgets({ ...DEFAULT_BUDGETS });
    setEmergencyFund({ ...DEFAULT_EMERGENCY_FUND });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return {
    transactions,
    schema,
    budgets,
    emergencyFund,
    theme,
    devMode,
    setDevMode,
    selectedMonth,
    setSelectedMonth,
    addTransactions,
    updateTransaction,
    deleteTransaction,
    togglePaid,
    updateBudget,
    updateEmergencyFund,
    updateSchema,
    resetSchemaToDefault,
    createBackupPayload,
    restoreFromBackup,
    clearAllData,
    loadSeedData,
    toggleTheme,
  };
}
