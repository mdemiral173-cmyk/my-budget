import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const variantClasses =
    toast.variant === 'success'
      ? 'bg-emerald-950/95 text-emerald-50 border-emerald-500/40 dark:bg-emerald-950/95'
      : toast.variant === 'error'
        ? 'bg-red-950/95 text-red-50 border-red-500/40 dark:bg-red-950/95'
        : 'bg-slate-900/95 text-slate-50 border-amber-500/40 dark:bg-slate-900/95';

  const Icon =
    toast.variant === 'success'
      ? CheckCircle2
      : toast.variant === 'error'
        ? AlertCircle
        : Info;

  const iconColor =
    toast.variant === 'success'
      ? 'text-emerald-400'
      : toast.variant === 'error'
        ? 'text-red-400'
        : 'text-amber-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 z-50 w-[calc(100%-24px)] max-w-md animate-toast"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
    >
      <div
        className={`flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md ${variantClasses}`}
      >
        <Icon className={`h-5 w-5 shrink-0 ${iconColor}`} />
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Bildirimi kapat"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
