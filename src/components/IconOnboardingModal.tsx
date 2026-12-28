import { useState } from 'react';
import { Check, Info, Sparkles } from 'lucide-react';
import { PRESET_APP_ICONS } from '../utils/appIcon';

interface IconOnboardingModalProps {
  onConfirm: (iconChoice: string) => void;
}

export function IconOnboardingModal({ onConfirm }: IconOnboardingModalProps) {
  const [selected, setSelected] = useState<'icon-1' | 'icon-2'>('icon-1');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="icon-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#090F12]/90 p-4 backdrop-blur-md"
      style={{
        paddingTop: 'max(16px, env(safe-area-inset-top))',
        paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
      }}
    >
      <div className="app-surface w-full max-w-md rounded-3xl p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
          <Sparkles className="h-6 w-6" />
        </div>

        <h2
          id="icon-onboarding-title"
          className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]"
        >
          My Budget Simgeni Seç
        </h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Uygulama başlığında ve telefon ana ekranında görünecek simgeni belirle.
        </p>

        <div className="mt-6 flex items-center justify-center gap-4">
          {PRESET_APP_ICONS.map((preset) => {
            const isActive = selected === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                id={`onboarding-${preset.id}`}
                onClick={() => setSelected(preset.id)}
                className={`group relative flex flex-col items-center rounded-3xl p-2.5 transition active:scale-[0.98] ${
                  isActive
                    ? 'bg-emerald-500/12 ring-2 ring-emerald-500 shadow-lg shadow-emerald-500/15'
                    : 'bg-black/[0.04] ring-1 ring-[var(--border-subtle)] hover:ring-emerald-500/40 dark:bg-white/[0.04]'
                }`}
              >
                <div className="relative h-32 w-32 overflow-hidden rounded-2xl shadow-md">
                  <img
                    src={preset.src512}
                    alt={preset.label}
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                  />
                  {isActive && (
                    <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-md">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span
                  className={`mt-2.5 text-sm font-bold ${
                    isActive ? 'text-emerald-500' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-2.5 text-left text-xs text-amber-700 dark:text-amber-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p className="leading-relaxed">
            Telefon ana ekranına eklemeden önce simgenizi seçerseniz, kısayol doğrudan seçtiğiniz
            simgeyle oluşur.
          </p>
        </div>

        <button
          type="button"
          id="onboarding-continue-btn"
          onClick={() => onConfirm(selected)}
          className="touch-target mt-5 w-full rounded-2xl bg-emerald-500 py-3.5 text-base font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
        >
          Devam Et
        </button>
      </div>
    </div>
  );
}
