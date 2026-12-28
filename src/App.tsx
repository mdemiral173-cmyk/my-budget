import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CreditCard,
  LayoutDashboard,
  Moon,
  PlusCircle,
  Settings,
  Sun,
} from 'lucide-react';
import { DashboardTab } from './components/DashboardTab';
import { GuideTab } from './components/GuideTab';
import { IconOnboardingModal } from './components/IconOnboardingModal';
import { InputTab } from './components/InputTab';
import { PaymentsTab } from './components/PaymentsTab';
import { SettingsTab } from './components/SettingsTab';
import { Toast } from './components/Toast';
import { useFinanceStore } from './hooks/useFinanceStore';
import type { TabId, ToastMessage } from './types';
import {
  applyAppIconToDocument,
  getSavedIconChoice,
  resolveIconUrls,
  saveIconChoice,
} from './utils/appIcon';
import { getDaysRemaining } from './utils/formatters';

const NAV_TABS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Özet', icon: LayoutDashboard },
  { id: 'input', label: 'Giriş', icon: PlusCircle },
  { id: 'payments', label: 'Kartlar', icon: CreditCard },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
  { id: 'guide', label: 'AI Kılavuz', icon: Bot },
];

const TAB_SUBTITLES: Record<TabId, string> = {
  dashboard: 'Özet & Nakit Akışı',
  input: 'Hızlı & Toplu Giriş',
  payments: 'Kartlar & Ödemeler',
  settings: 'Şema & Veri Yönetimi',
  guide: 'Yapay Zeka Kılavuzu',
};

export function App() {
  const store = useFinanceStore();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  // App icon state & first-launch onboarding
  const [savedIcon, setSavedIcon] = useState<string | null>(() => getSavedIconChoice());
  const showOnboarding = savedIcon === null;
  const activeIconChoice = savedIcon ?? 'icon-1';
  const resolvedIcon = useMemo(() => resolveIconUrls(activeIconChoice), [activeIconChoice]);

  // Toast state (2.5s auto-dismiss)
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Virtual keyboard detection (prevents fixed bottom nav jumping on HyperOS & One UI)
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const showToast = useCallback(
    (message: string, variant: 'success' | 'error' | 'info' = 'success') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: `${Date.now()}`, message, variant });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 2500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Apply icon to favicon, apple-touch-icon, and dynamic manifest Blob URL
  useEffect(() => {
    applyAppIconToDocument(activeIconChoice, store.theme);
  }, [activeIconChoice, store.theme]);

  // Detect mobile soft keyboard via visualViewport + input focus
  useEffect(() => {
    const isEditableElement = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = (el as HTMLInputElement).type;
        return !['checkbox', 'radio', 'button', 'submit', 'file'].includes(type);
      }
      return el.isContentEditable;
    };

    const updateKeyboardState = () => {
      const vv = window.visualViewport;
      const activeIsInput = isEditableElement(document.activeElement);
      if (vv && activeIsInput) {
        const heightDrop = window.innerHeight - vv.height;
        setIsKeyboardOpen(heightDrop > 140);
      } else if (!activeIsInput) {
        setIsKeyboardOpen(false);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (isEditableElement(e.target)) {
        updateKeyboardState();
        // Gently keep focused input visible above soft keyboard
        window.setTimeout(() => {
          if (e.target instanceof HTMLElement) {
            e.target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          updateKeyboardState();
        }, 180);
      }
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isEditableElement(document.activeElement)) {
          setIsKeyboardOpen(false);
        }
      }, 120);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', updateKeyboardState);

    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', updateKeyboardState);
    };
  }, []);

  const urgentUnpaidCount = useMemo(() => {
    return store.transactions.filter((tx) => {
      if (tx.type !== 'expense' || tx.isPaid || !tx.dueDate) return false;
      const rem = getDaysRemaining(tx.dueDate);
      return rem !== null && rem <= 7;
    }).length;
  }, [store.transactions]);

  const handleSelectIcon = useCallback((choice: string) => {
    saveIconChoice(choice);
    setSavedIcon(choice);
  }, []);

  const handleOnboardingConfirm = useCallback(
    (choice: string) => {
      saveIconChoice(choice);
      setSavedIcon(choice);
      showToast('My Budget simgeniz kaydedildi', 'success');
    },
    [showToast]
  );

  return (
    <div
      className="min-h-[100dvh] w-full overflow-y-auto overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      {/* Top Toast */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* First-Launch Icon Picker Modal */}
      {showOnboarding && <IconOnboardingModal onConfirm={handleOnboardingConfirm} />}

      {/* Sticky Safe-Area Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              id="header-app-icon"
              src={resolvedIcon.previewSrc}
              alt="My Budget Simgesi"
              className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-md ring-1 ring-white/10"
            />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold leading-tight tracking-tight">
                My Budget
              </h1>
              <p className="truncate text-xs font-medium text-[var(--text-muted)]">
                {TAB_SUBTITLES[activeTab]}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="theme-toggle-btn"
            onClick={() => {
              store.toggleTheme();
              showToast(
                store.theme === 'dark' ? 'Açık tema etkinleştirildi' : 'Koyu tema etkinleştirildi',
                'info'
              );
            }}
            aria-label={store.theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            className="touch-target flex shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition active:scale-95"
          >
            {store.theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-slate-700" />
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Content Area (pb-28 + safe-area so bottom nav never overlaps) */}
      <main
        className="mx-auto w-full max-w-2xl px-3.5 pt-4 pb-28"
        style={{ paddingBottom: 'calc(112px + env(safe-area-inset-bottom, 0px))' }}
      >
        {activeTab === 'dashboard' && (
          <DashboardTab
            transactions={store.transactions}
            schema={store.schema}
            budgets={store.budgets}
            emergencyFund={store.emergencyFund}
            selectedMonth={store.selectedMonth}
            theme={store.theme}
            onSelectMonth={store.setSelectedMonth}
            onTogglePaid={store.togglePaid}
            onUpdateBudget={store.updateBudget}
            onUpdateEmergencyFund={store.updateEmergencyFund}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'input' && (
          <InputTab
            transactions={store.transactions}
            schema={store.schema}
            selectedMonth={store.selectedMonth}
            devMode={store.devMode}
            onAddTransactions={store.addTransactions}
            onUpdateTransaction={store.updateTransaction}
            onDeleteTransaction={store.deleteTransaction}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsTab
            transactions={store.transactions}
            schema={store.schema}
            selectedMonth={store.selectedMonth}
            onTogglePaid={store.togglePaid}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            transactions={store.transactions}
            schema={store.schema}
            budgets={store.budgets}
            emergencyFund={store.emergencyFund}
            selectedIcon={activeIconChoice}
            devMode={store.devMode}
            onToggleDevMode={store.setDevMode}
            onSelectIcon={handleSelectIcon}
            onUpdateSchema={store.updateSchema}
            onResetSchema={store.resetSchemaToDefault}
            onCreateBackup={store.createBackupPayload}
            onRestoreBackup={store.restoreFromBackup}
            onClearAllData={store.clearAllData}
            onLoadSeedData={store.loadSeedData}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'guide' && (
          <GuideTab schema={store.schema} onShowToast={showToast} />
        )}
      </main>

      {/* Fixed Safe-Area Bottom Navigation Bar (5 Clean Tabs) */}
      <nav
        aria-label="Alt Menü"
        className={`fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg transition-transform duration-200 ${
          isKeyboardOpen ? 'pointer-events-none translate-y-full opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="mx-auto grid w-full max-w-2xl grid-cols-5 px-1.5 py-1.5">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const showAlertDot = tab.id === 'payments' && urgentUnpaidCount > 0;

            return (
              <button
                key={tab.id}
                type="button"
                id={`nav-tab-${tab.id}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`touch-target relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition active:scale-95 ${
                  isActive
                    ? 'bg-emerald-500/12 text-emerald-500'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  {showAlertDot && (
                    <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-extrabold text-white">
                      {urgentUnpaidCount}
                    </span>
                  )}
                </div>
                <span className="w-full truncate text-center text-[11px] font-bold leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
