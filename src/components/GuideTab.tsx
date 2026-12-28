import { useMemo } from 'react';
import { Bot, CheckCircle2, Copy, FileSpreadsheet, Sparkles } from 'lucide-react';
import type { ParserSchema } from '../types';
import { copyToClipboard, generateAiGuidePrompt } from '../utils/exportImport';

interface GuideTabProps {
  schema: ParserSchema;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function GuideTab({ schema, onShowToast }: GuideTabProps) {
  const guidePrompt = useMemo(() => generateAiGuidePrompt(schema), [schema]);

  const handleCopyGuide = async () => {
    const ok = await copyToClipboard(guidePrompt);
    onShowToast(
      ok
        ? 'AI Kullanma Kılavuzu panoya kopyalandı'
        : 'Panoya kopyalanamadı, metni manuel kopyalayın.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-4">
      {/* Hero Copy Banner */}
      <section className="app-surface space-y-3.5 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
            <Bot className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight">
              My Budget — Yapay Zeka Kullanma Kılavuzu
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Bu metni kopyalayıp Gemini, ChatGPT veya Claude sohbetinin başına yapıştırın.
              Ekstrelerinizi tek seferde My Budget formatına çevirebilir ve bütçe analizi
              alabilirsiniz.
            </p>
          </div>
        </div>

        {/* Live Schema Sync Badges */}
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Aktif Şema ile Senkron
          </span>
          <span className="rounded-lg bg-black/5 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] dark:bg-white/10">
            Ayırıcı: {schema.delimiter}
          </span>
          <span className="rounded-lg bg-black/5 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] dark:bg-white/10">
            {schema.incomeCategories.length} Gelir / {schema.expenseCategories.length} Gider Kat.
          </span>
        </div>

        <button
          type="button"
          id="copy-ai-guide-btn"
          onClick={handleCopyGuide}
          className="touch-target flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-base font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
        >
          <Copy className="h-5 w-5 shrink-0" />
          <span>Kılavuzu Panoya Kopyala</span>
        </button>
      </section>

      {/* Dynamic Prompt Preview */}
      <section className="app-surface space-y-2.5 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Kopyalanacak Kılavuz Metni (Canlı Şema)
          </span>
          <Sparkles className="h-4 w-4 text-amber-500" />
        </div>

        <pre
          id="ai-guide-preview"
          className="custom-scroll max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3.5 font-sans text-xs leading-relaxed text-[var(--text-primary)] dark:bg-[#0D1417]"
        >
          {guidePrompt}
        </pre>
      </section>

      {/* Quick Workflow Steps */}
      <section className="app-surface space-y-2.5 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-amber-500" />
          <h3 className="text-sm font-bold">3 Adımda PDF Ekstre Aktarımı</h3>
        </div>
        <ol className="space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          <li className="rounded-xl bg-black/[0.03] px-3 py-2 dark:bg-white/[0.03]">
            <strong className="text-[var(--text-primary)]">1.</strong> Yukarıdaki butondan
            kılavuzu kopyalayıp yapay zekaya gönderin ve kredi kartı PDF ekstrenizi yükleyin.
          </li>
          <li className="rounded-xl bg-black/[0.03] px-3 py-2 dark:bg-white/[0.03]">
            <strong className="text-[var(--text-primary)]">2.</strong> Yapay zekanın ürettiği kod
            bloğunu kopyalayıp <strong>Giriş &gt; Toplu Giriş</strong> sekmesine yapıştırın ve{' '}
            <strong>Önizle / Ayrıştır</strong> deyin.
          </li>
          <li className="rounded-xl bg-black/[0.03] px-3 py-2 dark:bg-white/[0.03]">
            <strong className="text-[var(--text-primary)]">3.</strong> Ay sonunda{' '}
            <strong>Ayarlar &gt; AI Analizi İçin Dışa Aktar</strong> ile raporunuzu kopyalayıp
            tasarruf analizi isteyin.
          </li>
        </ol>
      </section>
    </div>
  );
}
