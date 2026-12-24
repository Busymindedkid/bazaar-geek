import {
  Check,
  Info,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import type { PricingSettings, Product } from '../types';
import {
  formatNumber,
  formatPercent,
  formatToman,
  parseNumericInput,
} from '../utils/formatters';
import {
  calculateSuggestedPrice,
  PRICING_MODE_META,
} from '../utils/pricing';

interface AiPricingPageProps {
  products: Product[];
  pricingSettings: PricingSettings;
  selectedProductId: string | null;
  onSelectProduct: (id: string) => void;
  onApplySellingPrice: (productId: string, newPrice: number) => void;
  onOpenSettings: () => void;
}

const FEATURED_IDS = ['prod-g102', 'prod-k552', 'prod-990evo', 'prod-archerc6'];

export function AiPricingPage({
  products,
  pricingSettings,
  selectedProductId,
  onSelectProduct,
  onApplySellingPrice,
  onOpenSettings,
}: AiPricingPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [manualPriceInput, setManualPriceInput] = useState('');

  const activeProduct = useMemo(() => {
    if (selectedProductId) {
      const found = products.find((p) => p.id === selectedProductId);
      if (found) return found;
    }
    return products[0] ?? null;
  }, [products, selectedProductId]);

  const calculation = useMemo(() => {
    if (!activeProduct) return null;
    return calculateSuggestedPrice(activeProduct, pricingSettings);
  }, [activeProduct, pricingSettings]);

  useEffect(() => {
    if (calculation) {
      setManualPriceInput(String(calculation.suggestedPrice));
    }
  }, [activeProduct?.id, calculation?.suggestedPrice]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.persianName.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const featuredProducts = useMemo(
    () =>
      FEATURED_IDS.map((id) => products.find((p) => p.id === id)).filter(
        (p): p is Product => Boolean(p)
      ),
    [products]
  );

  const effectivePrice = parseNumericInput(manualPriceInput);
  const effectiveProfit = activeProduct ? effectivePrice - activeProduct.purchasePrice : 0;
  const effectiveMargin =
    effectivePrice > 0 ? (effectiveProfit / effectivePrice) * 100 : 0;
  const effectiveMarkup =
    activeProduct && activeProduct.purchasePrice > 0
      ? (effectiveProfit / activeProduct.purchasePrice) * 100
      : 0;
  const isOverridden =
    calculation !== null && effectivePrice !== calculation.suggestedPrice;

  const adjustManualPrice = (delta: number) => {
    const next = Math.max(0, effectivePrice + delta);
    setManualPriceInput(String(next));
  };

  return (
    <main className="animate-fade-in mx-auto w-full max-w-6xl px-5 pt-6 pb-14 sm:px-9">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-[#1e2631] sm:text-[28px]">
              دستیار قیمت‌گذاری هوشمند
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/90 bg-amber-50/85 px-3 py-1 text-[11px] font-semibold text-amber-800">
              <Info className="h-3.5 w-3.5" />
              نسخه نمایشی — داده‌های بازار نمونه هستند
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            هیچ اتصال واقعی به ترب یا دیجیکالا وجود ندارد؛ قیمت‌های بازار فقط برای نمایش فرمول‌ها شبیه‌سازی شده‌اند.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white/90"
        >
          <Settings2 className="h-4 w-4 text-sky-600" />
          حالت فعال: {PRICING_MODE_META[pricingSettings.mode].shortLabel}
        </button>
      </div>

      {/* Quick Featured Product Chips */}
      {featuredProducts.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">نمونه‌های پیشنهادی:</span>
          {featuredProducts.map((product) => {
            const isSelected = activeProduct?.id === product.id;
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onSelectProduct(product.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? 'border-indigo-300/90 bg-white/95 text-[#2d52c4] shadow-[0_6px_18px_rgba(92,130,224,0.16)]'
                    : 'border-white/80 bg-white/55 text-slate-600 hover:bg-white/85 hover:text-slate-900'
                }`}
              >
                <span dir="ltr">{product.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split View */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Product Selector Column */}
        <GlassCard className="p-4 lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجوی محصول برای تحلیل..."
              className="soft-input w-full rounded-full py-2.5 pr-10 pl-4 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <ul className="mt-3 max-h-[500px] space-y-1.5 overflow-y-auto pl-1">
            {filteredProducts.map((product) => {
              const selected = activeProduct?.id === product.id;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className={`w-full rounded-2xl border p-3 text-right transition-all ${
                      selected
                        ? 'border-sky-300/90 bg-white/90 shadow-[0_6px_18px_rgba(82,132,204,0.12)]'
                        : 'border-transparent bg-white/35 hover:bg-white/70'
                    }`}
                  >
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {product.persianName}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span dir="ltr" className="truncate">
                        {product.name}
                      </span>
                      <span className="tabular-nums shrink-0 font-semibold text-slate-700">
                        {formatNumber(product.sellingPrice)}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
            {filteredProducts.length === 0 && (
              <li className="py-8 text-center text-xs text-slate-500">
                محصولی پیدا نشد.
              </li>
            )}
          </ul>
        </GlassCard>

        {/* Analysis Panel */}
        <div className="space-y-5 lg:col-span-8">
          {activeProduct && calculation ? (
            <>
              {/* Product Identification & Suggested Price Hero Card */}
              <GlassCard strong className="p-6">
                <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sky-100/85 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                        {activeProduct.brand}
                      </span>
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] text-slate-600">
                        {activeProduct.sku}
                      </span>
                    </div>
                    <h2 className="mt-2.5 text-xl font-bold text-slate-800">
                      {activeProduct.persianName}
                    </h2>
                    <p dir="ltr" className="mt-0.5 text-right text-sm text-slate-500">
                      {activeProduct.name}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/90 bg-white/75 px-4 py-3 text-right">
                    <p className="text-[11px] text-slate-500">قیمت فروش فعلی در فروشگاه</p>
                    <p className="tabular-nums mt-0.5 text-base font-bold text-slate-800">
                      {formatToman(activeProduct.sellingPrice)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      قیمت خرید:{' '}
                      <span className="tabular-nums font-semibold text-slate-700">
                        {formatToman(activeProduct.purchasePrice)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Suggested Price + Manual Override */}
                <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="rounded-2xl border border-indigo-200/75 bg-gradient-to-br from-sky-50/90 to-indigo-50/80 p-5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                        <Sparkles className="h-4 w-4" />
                        قیمت پیشنهادی سیستم
                      </span>
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={() => setManualPriceInput(String(calculation.suggestedPrice))}
                          className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-medium text-slate-600 transition-colors hover:bg-white"
                        >
                          <RotateCcw className="h-3 w-3" />
                          بازگشت به پیشنهاد
                        </button>
                      )}
                    </div>

                    <p className="tabular-nums mt-2 text-3xl font-bold text-[#1e2631]">
                      {formatToman(calculation.suggestedPrice)}
                    </p>

                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      {calculation.formulaLabel}: {calculation.formulaDetail}
                    </p>

                    {calculation.guardrailApplied && (
                      <p className="mt-2 rounded-xl bg-amber-100/80 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                        قانون محافظ حداقل حاشیه سود ({formatPercent(pricingSettings.minMarginPercent)}) اعمال شد.
                      </p>
                    )}
                  </div>

                  {/* Manual Adjust Box */}
                  <div className="flex flex-col justify-between rounded-2xl border border-white/90 bg-white/75 p-5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        تغییر دستی قیمت فروش (تومان)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={manualPriceInput}
                        onChange={(e) => setManualPriceInput(e.target.value)}
                        className="soft-input tabular-nums mt-2 w-full rounded-2xl px-4 py-3 text-left text-lg font-bold text-slate-800"
                      />
                      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                        {[-50000, -10000, 10000, 50000].map((step) => (
                          <button
                            key={step}
                            type="button"
                            onClick={() => adjustManualPrice(step)}
                            className="tabular-nums whitespace-nowrap rounded-full border border-slate-200/80 bg-white/85 px-1.5 py-1 text-center text-[11px] font-medium text-slate-600 transition-colors hover:bg-sky-50 hover:text-sky-700"
                          >
                            {step > 0 ? `+${formatNumber(step)}` : formatNumber(step)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplySellingPrice(activeProduct.id, effectivePrice)}
                      className="fab-blue mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.01]"
                    >
                      <Check className="h-4 w-4" />
                      اعمال قیمت روی محصول ({formatToman(effectivePrice)})
                    </button>
                  </div>
                </div>

                {/* Live Profit Breakdown */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white/65 p-3.5">
                    <p className="text-[11px] text-slate-500">سود برآوردی هر واحد</p>
                    <p
                      className={`tabular-nums mt-1 text-base font-bold ${
                        effectiveProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatToman(effectiveProfit)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/65 p-3.5">
                    <p className="text-[11px] text-slate-500">حاشیه سود (روی فروش)</p>
                    <p className="tabular-nums mt-1 flex items-center gap-1 text-base font-bold text-slate-800">
                      <TrendingUp className="h-4 w-4 text-sky-600" />
                      {formatPercent(effectiveMargin)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/65 p-3.5">
                    <p className="text-[11px] text-slate-500">درصد افزایش روی خرید (Markup)</p>
                    <p className="tabular-nums mt-1 text-base font-bold text-indigo-700">
                      {formatPercent(effectiveMarkup)}
                    </p>
                  </div>
                </div>
              </GlassCard>

              {/* Mock Market Reference Prices */}
              <GlassCard className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      مقایسه با قیمت‌های نمایشی بازار
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      مقادیر زیر صرفاً داده‌های نمونه برای شبیه‌سازی هستند و از هیچ سرویس بیرونی دریافت نشده‌اند.
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100/85 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                    داده‌های نمایشی (Demo)
                  </span>
                </div>

                {calculation.marketMin !== null &&
                  calculation.marketMax !== null &&
                  calculation.marketAverage !== null && (
                    <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="rounded-2xl bg-white/65 p-3">
                        <p className="text-slate-500">کمترین (دمو)</p>
                        <p className="tabular-nums mt-1 font-bold text-emerald-700">
                          {formatToman(calculation.marketMin)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/65 p-3">
                        <p className="text-slate-500">میانگین (دمو)</p>
                        <p className="tabular-nums mt-1 font-bold text-sky-700">
                          {formatToman(calculation.marketAverage)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/65 p-3">
                        <p className="text-slate-500">بیشترین (دمو)</p>
                        <p className="tabular-nums mt-1 font-bold text-slate-700">
                          {formatToman(calculation.marketMax)}
                        </p>
                      </div>
                    </div>
                  )}

                <div className="mt-4 space-y-2.5">
                  {activeProduct.marketSamples.map((sample) => {
                    const diff = effectivePrice - sample.price;
                    return (
                      <div
                        key={sample.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/80 bg-white/60 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-800">
                            {sample.sourceLabel}
                          </p>
                          {sample.note && (
                            <p className="text-[11px] text-slate-500">{sample.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              diff <= 0
                                ? 'bg-emerald-100/80 text-emerald-700'
                                : 'bg-amber-100/80 text-amber-800'
                            }`}
                          >
                            {diff === 0
                              ? 'هم‌قیمت'
                              : diff < 0
                                ? `${formatToman(Math.abs(diff))} ارزان‌تر`
                                : `${formatToman(diff)} گران‌تر`}
                          </span>
                          <span className="tabular-nums font-bold text-slate-800">
                            {formatToman(sample.price)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </>
          ) : (
            <GlassCard className="p-10 text-center text-sm text-slate-500">
              یک محصول را از ستون کناری انتخاب کنید.
            </GlassCard>
          )}
        </div>
      </div>
    </main>
  );
}
