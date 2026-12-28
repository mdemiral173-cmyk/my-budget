import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  Info,
  RotateCcw,
  Save,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_PARSER_SCHEMA } from '../data/defaults';
import type { AppBackupData, EmergencyFund, ParserSchema, Transaction } from '../types';
import {
  cropImageToSquareDataUrl,
  PRESET_APP_ICONS,
  resolveIconUrls,
} from '../utils/appIcon';
import {
  copyToClipboard,
  downloadTextFile,
  generateAiAnalysisReport,
  parseBackupJson,
} from '../utils/exportImport';
import { getTodayIso } from '../utils/formatters';
import { validateParserSchema } from '../utils/parser';

interface SettingsTabProps {
  transactions: Transaction[];
  schema: ParserSchema;
  budgets: Record<string, number>;
  emergencyFund: EmergencyFund;
  selectedIcon: string;
  devMode: boolean;
  onToggleDevMode: (enabled: boolean) => void;
  onSelectIcon: (iconChoice: string) => void;
  onUpdateSchema: (schema: ParserSchema) => void;
  onResetSchema: () => void;
  onCreateBackup: () => AppBackupData;
  onRestoreBackup: (backup: AppBackupData) => void;
  onClearAllData: () => void;
  onLoadSeedData: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function SettingsTab({
  transactions,
  schema,
  budgets,
  emergencyFund,
  selectedIcon,
  devMode,
  onToggleDevMode,
  onSelectIcon,
  onUpdateSchema,
  onResetSchema,
  onCreateBackup,
  onRestoreBackup,
  onClearAllData,
  onLoadSeedData,
  onShowToast,
}: SettingsTabProps) {
  const [schemaText, setSchemaText] = useState<string>(() => JSON.stringify(schema, null, 2));
  const [prevSchemaRef, setPrevSchemaRef] = useState<ParserSchema>(schema);
  if (schema !== prevSchemaRef) {
    setPrevSchemaRef(schema);
    setSchemaText(JSON.stringify(schema, null, 2));
  }
  const [importText, setImportText] = useState<string>('');
  const [showJsonPreview, setShowJsonPreview] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const schemaValidation = useMemo(() => {
    try {
      const parsed = JSON.parse(schemaText);
      return validateParserSchema(parsed);
    } catch (err) {
      return {
        valid: false,
        error: `JSON sözdizimi hatası: ${(err as Error).message}`,
      };
    }
  }, [schemaText]);

  const aiReportText = useMemo(
    () => generateAiAnalysisReport(transactions, budgets, emergencyFund, schema),
    [transactions, budgets, emergencyFund, schema]
  );

  const backupJsonText = useMemo(
    () => JSON.stringify(onCreateBackup(), null, 2),
    [onCreateBackup]
  );

  const resolvedIcon = resolveIconUrls(selectedIcon);
  const todayIso = getTodayIso();

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const croppedDataUrl = await cropImageToSquareDataUrl(file, 256);
      onSelectIcon(croppedDataUrl);
      onShowToast('Özel simge 256x256 olarak kırpıldı ve uygulandı', 'success');
    } catch (err) {
      onShowToast((err as Error).message || 'Görsel işlenemedi.', 'error');
    }
  };

  const handleApplySchema = () => {
    if (!schemaValidation.valid || !schemaValidation.schema) {
      onShowToast(schemaValidation.error || 'Geçersiz JSON şeması.', 'error');
      return;
    }
    onUpdateSchema(schemaValidation.schema);
    onShowToast('Şema güncellendi ve parser ile AI Kılavuzu senkronize edildi', 'success');
  };

  const handleResetSchema = () => {
    onResetSchema();
    setSchemaText(JSON.stringify(DEFAULT_PARSER_SCHEMA, null, 2));
    onShowToast('Varsayılan parser şeması geri yüklendi', 'info');
  };

  const handleCopyAiReport = async () => {
    const ok = await copyToClipboard(aiReportText);
    onShowToast(
      ok ? 'AI analiz raporu panoya kopyalandı' : 'Panoya kopyalanamadı, metni manuel seçin.',
      ok ? 'success' : 'error'
    );
  };

  const handleDownloadAiReport = () => {
    const filename = `my-budget-rapor-${todayIso}.txt`;
    const ok = downloadTextFile(aiReportText, filename, 'text/plain;charset=utf-8');
    onShowToast(
      ok ? `${filename} indirildi` : 'Dosya indirilemedi, panoya kopyala seçeneğini kullanın.',
      ok ? 'success' : 'error'
    );
  };

  const handleCopyJsonBackup = async () => {
    const ok = await copyToClipboard(backupJsonText);
    onShowToast(
      ok ? 'JSON yedeği panoya kopyalandı' : 'Panoya kopyalanamadı.',
      ok ? 'success' : 'error'
    );
  };

  const handleDownloadJsonBackup = () => {
    const filename = `my-budget-yedek-${todayIso}.json`;
    const ok = downloadTextFile(backupJsonText, filename, 'application/json;charset=utf-8');
    onShowToast(
      ok ? `${filename} indirildi` : 'Dosya indirilemedi, panoya kopyala seçeneğini kullanın.',
      ok ? 'success' : 'error'
    );
  };

  const applyImportedJsonString = (raw: string) => {
    if (!raw.trim()) {
      onShowToast('İçe aktarılacak JSON metni boş.', 'error');
      return;
    }
    const result = parseBackupJson(raw);
    if (!result.valid || !result.data) {
      onShowToast(result.error || 'Yedek dosyası geçersiz.', 'error');
      return;
    }
    onRestoreBackup(result.data);
    setImportText('');
    onShowToast(`${result.data.transactions.length} kayıt içeren yedek yüklendi`, 'success');
  };

  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      applyImportedJsonString(String(reader.result ?? ''));
    };
    reader.onerror = () => {
      onShowToast('Dosya okunurken hata oluştu.', 'error');
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="space-y-4">
      {/* 1. APP ICON SELECTOR CARD */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5 text-emerald-500" />
          <div>
            <h2 className="text-base font-bold tracking-tight">Uygulama Simgesi</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Header logosu, sekme ikonu ve PWA ana ekran simgesi anında güncellenir
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {PRESET_APP_ICONS.map((preset) => {
            const isActive = selectedIcon === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                id={`settings-${preset.id}`}
                onClick={() => {
                  onSelectIcon(preset.id);
                  onShowToast(`${preset.label} uygulama simgesi olarak ayarlandı`, 'success');
                }}
                className={`relative flex flex-col items-center rounded-2xl p-2 transition active:scale-[0.98] ${
                  isActive
                    ? 'bg-emerald-500/12 ring-2 ring-emerald-500'
                    : 'bg-black/[0.03] ring-1 ring-[var(--border-subtle)] dark:bg-white/[0.03]'
                }`}
              >
                <div className="relative aspect-square w-full max-w-[96px] overflow-hidden rounded-xl shadow-sm">
                  <img
                    src={preset.src192}
                    alt={preset.label}
                    className="h-full w-full object-cover"
                  />
                  {isActive && (
                    <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <span className="mt-1.5 text-xs font-bold">{preset.label}</span>
              </button>
            );
          })}

          {/* 3rd Option: Upload from Gallery (Canvas 256x256 crop) */}
          <button
            type="button"
            id="upload-custom-icon-btn"
            onClick={() => galleryInputRef.current?.click()}
            className={`relative flex flex-col items-center justify-center rounded-2xl p-2 transition active:scale-[0.98] ${
              resolvedIcon.isCustom
                ? 'bg-emerald-500/12 ring-2 ring-emerald-500'
                : 'border border-dashed border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02]'
            }`}
          >
            <div className="relative flex aspect-square w-full max-w-[96px] items-center justify-center overflow-hidden rounded-xl bg-black/5 dark:bg-white/5">
              {resolvedIcon.isCustom ? (
                <>
                  <img
                    src={resolvedIcon.previewSrc}
                    alt="Özel Simge"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </>
              ) : (
                <Upload className="h-6 w-6 text-[var(--text-muted)]" />
              )}
            </div>
            <span className="mt-1.5 text-center text-xs font-bold">Galeriden Yükle</span>
          </button>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleGalleryUpload}
            className="hidden"
          />
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p className="leading-relaxed">
            Telefon ana ekranına eklemeden önce simgenizi seçerseniz, kısayol doğrudan seçtiğiniz
            simgeyle oluşur.
          </p>
        </div>
      </section>

      {/* 2. DEVELOPER MODE TOGGLE */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                devMode
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-black/5 text-[var(--text-muted)] dark:bg-white/5'
              }`}
            >
              <Terminal className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-tight">
                Geliştirici Modu (Developer Mode)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Toplu metinle veri girişi ve dinamik JSON şema editörünü açar
              </p>
            </div>
          </div>

          <button
            type="button"
            id="dev-mode-toggle-btn"
            role="switch"
            aria-checked={devMode}
            aria-label="Geliştirici Modu anahtarı"
            onClick={() => {
              const next = !devMode;
              onToggleDevMode(next);
              onShowToast(
                next
                  ? 'Geliştirici Modu aktif: Toplu metin girişi ve şema araçları açıldı'
                  : 'Geliştirici Modu kapatıldı',
                next ? 'success' : 'info'
              );
            }}
            className={`touch-target relative inline-flex h-11 w-16 shrink-0 items-center rounded-full p-1 transition-colors ${
              devMode ? 'bg-emerald-500' : 'bg-black/20 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-7 w-7 rounded-full bg-white shadow-md transition-transform ${
                devMode ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* 3. DYNAMIC PARSER SCHEMA JSON EDITOR (Developer Mode only) */}
      {devMode && (
        <section className="app-surface space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Code2 className="h-5 w-5 shrink-0 text-emerald-500" />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold tracking-tight">
                  Dinamik Parser Şeması (JSON)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Ayırıcı, sütun sırası, tarih formatı ve kategorileri anında değiştirin
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                schemaValidation.valid
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-red-500/15 text-red-500'
              }`}
            >
              {schemaValidation.valid ? 'Geçerli Şema' : 'Hatalı JSON'}
            </span>
          </div>

          <textarea
            id="schema-json-textarea"
            rows={11}
            value={schemaText}
            onChange={(e) => setSchemaText(e.target.value)}
            spellCheck={false}
            className="custom-scroll w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3 font-mono-num text-base leading-relaxed outline-none focus:border-emerald-500 dark:bg-[#0D1417]"
          />

          {!schemaValidation.valid && (
            <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
              {schemaValidation.error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              id="apply-schema-btn"
              onClick={handleApplySchema}
              className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition active:scale-[0.98]"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span>Şemayı Uygula ve Kaydet</span>
            </button>
            <button
              type="button"
              id="reset-schema-btn"
              onClick={handleResetSchema}
              className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 text-xs font-bold text-[var(--text-secondary)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Varsayılana Sıfırla</span>
            </button>
          </div>
        </section>
      )}

      {/* 3. AI ANALYSIS EXPORT CENTER */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-amber-500" />
          <div>
            <h2 className="text-base font-bold tracking-tight">AI Analizi İçin Dışa Aktar</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Gemini, ChatGPT veya Claude’a yapıştırıp bütçe yorumu alabileceğiniz temiz rapor
            </p>
          </div>
        </div>

        <pre className="custom-scroll max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3 font-mono-num text-xs text-[var(--text-secondary)] dark:bg-[#0D1417]">
          {aiReportText}
        </pre>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="copy-ai-report-btn"
            onClick={handleCopyAiReport}
            className="touch-target flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 transition active:scale-[0.98] sm:text-sm"
          >
            <Copy className="h-4 w-4 shrink-0" />
            <span>Panoya Kopyala</span>
          </button>
          <button
            type="button"
            id="download-ai-report-btn"
            onClick={handleDownloadAiReport}
            className="touch-target flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-black/[0.03] px-3 text-xs font-bold transition active:scale-[0.98] dark:bg-white/[0.04] sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>.txt İndir</span>
          </button>
        </div>
      </section>

      {/* 4. FULL JSON BACKUP EXPORT & IMPORT CENTER */}
      <section className="app-surface space-y-4 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <FileJson className="h-5 w-5 text-emerald-500" />
          <div>
            <h2 className="text-base font-bold tracking-tight">Tam Yedek Al &amp; Yükle (JSON)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tüm kayıtlar, şema, bütçe limitleri ve acil durum fonunu cihazlar arası aktarın
            </p>
          </div>
        </div>

        {/* Export JSON */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="copy-json-backup-btn"
              onClick={handleCopyJsonBackup}
              className="touch-target flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 text-xs font-bold text-emerald-600 transition active:scale-[0.98] dark:text-emerald-400 sm:text-sm"
            >
              <Copy className="h-4 w-4 shrink-0" />
              <span>JSON Kopyala</span>
            </button>
            <button
              type="button"
              id="download-json-backup-btn"
              onClick={handleDownloadJsonBackup}
              className="touch-target flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-black/[0.03] px-3 text-xs font-bold transition active:scale-[0.98] dark:bg-white/[0.04] sm:text-sm"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>.json İndir</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowJsonPreview((p) => !p)}
            className="text-xs font-semibold text-[var(--text-muted)] underline-offset-2 hover:underline"
          >
            {showJsonPreview ? 'JSON önizlemesini gizle' : 'JSON yedek önizlemesini göster'}
          </button>

          {showJsonPreview && (
            <pre className="custom-scroll max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3 font-mono-num text-[11px] text-[var(--text-secondary)] dark:bg-[#0D1417]">
              {backupJsonText}
            </pre>
          )}
        </div>

        {/* Import JSON (Dual-Layer: File + Paste Textarea) */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3.5">
          <h3 className="text-sm font-bold">Yedekten İçe Aktar</h3>

          <button
            type="button"
            id="import-file-btn"
            onClick={() => backupFileInputRef.current?.click()}
            className="touch-target flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/[0.06] px-4 text-sm font-bold text-emerald-600 transition active:scale-[0.98] dark:text-emerald-400"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>.json Dosyası Seç ve Yükle</span>
          </button>
          <input
            ref={backupFileInputRef}
            type="file"
            accept=".json,application/json,text/plain"
            onChange={handleBackupFileSelected}
            className="hidden"
          />

          <textarea
            id="import-json-textarea"
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Veya yedek JSON metnini doğrudan buraya yapıştırın..."
            className="custom-scroll w-full rounded-xl border border-[var(--border-subtle)] bg-black/[0.04] p-3 font-mono-num text-base outline-none focus:border-emerald-500 dark:bg-[#0D1417]"
          />

          <button
            type="button"
            id="import-text-btn"
            onClick={() => applyImportedJsonString(importText)}
            className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 transition active:scale-[0.98]"
          >
            <Database className="h-4 w-4 shrink-0" />
            <span>Yapıştırılan Metinden Yükle</span>
          </button>
        </div>
      </section>

      {/* 5. RESET / SAMPLE DATA CONTROLS */}
      <section className="app-surface space-y-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-red-500" />
          <h2 className="text-base font-bold tracking-tight">Veri Sıfırlama</h2>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              onLoadSeedData();
              setConfirmClear(false);
              onShowToast('2 aylık örnek veri seti yeniden yüklendi', 'success');
            }}
            className="touch-target flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 text-xs font-bold text-[var(--text-primary)]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Örnek Verileri Yeniden Yükle</span>
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="touch-target flex items-center justify-center gap-2 rounded-xl bg-red-500/15 px-4 text-xs font-bold text-red-500"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>Tüm Verileri Temizle</span>
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                  onShowToast('Tüm kayıtlar temizlendi', 'info');
                }}
                className="touch-target flex-1 rounded-xl bg-red-500 px-3 text-xs font-extrabold text-white"
              >
                Evet, Sil
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="touch-target rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-bold"
              >
                İptal
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
