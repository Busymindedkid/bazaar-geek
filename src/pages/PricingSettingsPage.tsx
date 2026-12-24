import {
  CheckCircle2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import { MarketAiSettingsCard } from '../components/MarketAiSettingsCard';
import { UsersManagementCard } from '../components/UsersManagementCard';
import type {
  MarketReferenceStrategy,
  PricingMode,
  PricingSettings,
  Product,
  RoundingStep,
} from '../types';
import { formatPercent, formatToman } from '../utils/formatters';
import {
  calculateSuggestedPrice,
  MARKET_STRATEGY_LABELS,
  PRICING_MODE_META,
} from '../utils/pricing';

interface PricingSettingsPageProps {
  settings: PricingSettings;
  sampleProduct: Product | null;
  isAdmin: boolean;
  onSave: (next: PricingSettings) => Promise<void> | void;
  onOpenAiPricing: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const DEFAULT_RULES: PricingSettings = {
  mode: 'manual',
  fixedMarkupPercent: 20,
  marketStrategy: 'average',
  marketAdjustmentPercent: 0,
  combinedMarkupWeight: 50,
  minMarginPercent: 10,
  roundingStep: 10000,
};

const MODE_ORDER: PricingMode[] = [
  'manual',
  'fixed_markup',
  'market_based',
  'combined',
];

const ROUNDING_OPTIONS: Array<{ value: RoundingStep; label: string }> = [
  { value: 0, label: 'بدون گرد کردن' },
  { value: 10000, label: 'ضریب ۱۰,۰۰۰ تومان' },
  { value: 50000, label: 'ضریب ۵۰,۰۰۰ تومان' },
  { value: 100000, label: 'ضریب ۱۰۰,۰۰۰ تومان' },
];

export function PricingSettingsPage({
  settings,
  sampleProduct,
  isAdmin,
  onSave,
  onOpenAiPricing,
  onNotify,
}: PricingSettingsPageProps) {
  const [draft, setDraft] = useState<PricingSettings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const previewResult = useMemo(() => {
    if (!sampleProduct) return null;
    return calculateSuggestedPrice(sampleProduct, draft, []);
  }, [sampleProduct, draft]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(settings);

  return (
    <main className="animate-fade-in mx-auto w-full max-w-6xl px-5 pt-6 pb-14 sm:px-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1e2631] sm:text-[28px]">
            تنظیمات قیمت‌گذاری
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            روش محاسبه قیمت پیشنهادی و پارامترهای نمایشی را انتخاب کنید.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_RULES)}
              className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-white/90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              مقادیر پیش‌فرض (دستی)
            </button>
            <button
              type="button"
              onClick={() => onSave(draft)}
              className="fab-blue inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02]"
            >
              <Save className="h-4 w-4" />
              ذخیره تنظیمات
            </button>
          </div>
        )}
      </div>

      {/* Pricing Mode Selector */}
      <section className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {MODE_ORDER.map((mode) => {
          const meta = PRICING_MODE_META[mode];
          const active = draft.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, mode }))}
              className={`rounded-3xl border p-5 text-right transition-all ${
                active
                  ? 'glass-panel-strong border-sky-300/95 ring-2 ring-sky-200/70'
                  : 'glass-panel border-white/80 hover:bg-white/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-800">{meta.shortLabel}</span>
                {active && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#3c64e0]" />
                )}
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-600">{meta.description}</p>
            </button>
          );
        })}
      </section>

      {/* Editable Rule Values + Live Preview */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <GlassCard className="p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-200/70 pb-4">
            <SlidersHorizontal className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-bold text-slate-800">
              پارامترهای نمایشی فرمول قیمت‌گذاری
            </h2>
          </div>

          <div className="mt-5 space-y-5">
            {/* Fixed Markup */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>درصد سود ثابت روی قیمت خرید</span>
                <span className="tabular-nums rounded-full bg-sky-100/85 px-2.5 py-0.5 font-bold text-sky-800">
                  {formatPercent(draft.fixedMarkupPercent)}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={1}
                value={draft.fixedMarkupPercent}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fixedMarkupPercent: Number(e.target.value),
                  }))
                }
                className="mt-2.5 w-full accent-indigo-500"
              />
            </div>

            {/* Market Reference Strategy */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  مرجع محاسبه در بازار (دمو)
                </label>
                <select
                  value={draft.marketStrategy}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      marketStrategy: e.target.value as MarketReferenceStrategy,
                    }))
                  }
                  className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
                >
                  {(Object.keys(MARKET_STRATEGY_LABELS) as MarketReferenceStrategy[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {MARKET_STRATEGY_LABELS[key]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  گرد کردن قیمت نهایی
                </label>
                <select
                  value={draft.roundingStep}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      roundingStep: Number(e.target.value) as RoundingStep,
                    }))
                  }
                  className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
                >
                  {ROUNDING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Market Adjustment */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>اختلاف هدف نسبت به بازار (منفی = رقابتی‌تر)</span>
                <span className="tabular-nums rounded-full bg-indigo-100/85 px-2.5 py-0.5 font-bold text-indigo-800">
                  {draft.marketAdjustmentPercent > 0 ? '+' : ''}
                  {formatPercent(draft.marketAdjustmentPercent)}
                </span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                step={0.5}
                value={draft.marketAdjustmentPercent}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    marketAdjustmentPercent: Number(e.target.value),
                  }))
                }
                className="mt-2.5 w-full accent-indigo-500"
              />
            </div>

            {/* Combined Weight */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>وزن هدف سود در حالت ترکیبی</span>
                <span className="tabular-nums text-slate-600">
                  سود: {formatPercent(draft.combinedMarkupWeight)} · بازار:{' '}
                  {formatPercent(100 - draft.combinedMarkupWeight)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={draft.combinedMarkupWeight}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    combinedMarkupWeight: Number(e.target.value),
                  }))
                }
                className="mt-2.5 w-full accent-sky-500"
              />
            </div>

            {/* Minimum Margin Guardrail */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>حداقل حاشیه سود مجاز (قانون محافظ)</span>
                <span className="tabular-nums rounded-full bg-emerald-100/85 px-2.5 py-0.5 font-bold text-emerald-800">
                  {formatPercent(draft.minMarginPercent)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={35}
                step={1}
                value={draft.minMarginPercent}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    minMarginPercent: Number(e.target.value),
                  }))
                }
                className="mt-2.5 w-full accent-emerald-500"
              />
            </div>
          </div>
        </GlassCard>

        {/* Live Calculation Preview */}
        <GlassCard strong className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-indigo-700">
              <Sparkles className="h-4 w-4" />
              <h2 className="text-base font-bold text-slate-800">
                پیش‌نمایش زنده فرمول
              </h2>
            </div>

            {sampleProduct && previewResult ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-white/85 bg-white/70 p-4">
                  <p className="text-xs text-slate-500">محصول نمونه:</p>
                  <p className="mt-1 font-bold text-slate-800">{sampleProduct.persianName}</p>
                  <p dir="ltr" className="text-right text-xs text-slate-500">
                    {sampleProduct.name}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">
                    قیمت خرید:{' '}
                    <span className="tabular-nums font-semibold">
                      {formatToman(sampleProduct.purchasePrice)}
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/90 to-indigo-50/80 p-5">
                  <p className="text-xs font-medium text-indigo-700">
                    {previewResult.formulaLabel}
                  </p>
                  <p className="tabular-nums mt-2 text-2xl font-bold text-[#1e2631]">
                    {formatToman(previewResult.suggestedPrice)}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-600">
                    {previewResult.formulaDetail}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-white/80 pt-3 text-xs">
                    <span className="text-slate-600">سود برآوردی واحد:</span>
                    <span
                      className={`tabular-nums font-bold ${
                        previewResult.estimatedProfit >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {formatToman(previewResult.estimatedProfit)}
                    </span>
                  </div>
                </div>

                {previewResult.guardrailApplied && (
                  <p className="rounded-xl bg-amber-100/85 px-3 py-2 text-[11px] font-medium text-amber-800">
                    توجه: حداقل حاشیه سود فعال شد و از کاهش قیمت زیر{' '}
                    {formatToman(previewResult.guardrailMinPrice)} جلوگیری کرد.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-6 space-y-2.5">
            {isDirty && (
              <p className="text-center text-xs font-medium text-amber-700">
                تغییرات ذخیره نشده دارید — دکمه «ذخیره تنظیمات» را بزنید.
              </p>
            )}
            <button
              type="button"
              onClick={onOpenAiPricing}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/90 bg-white/80 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-[#2d52c4]"
            >
              آزمایش در دستیار قیمت‌گذاری هوشمند
            </button>
          </div>
        </GlassCard>
      </div>

      {/* Admin-only Market Source / AI Provider & RBAC Users Management */}
      {isAdmin && (
        <div className="mt-6 space-y-5">
          <MarketAiSettingsCard onNotify={onNotify} />
          <UsersManagementCard onNotify={onNotify} />
        </div>
      )}
    </main>
  );
}
