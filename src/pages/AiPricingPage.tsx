import {
  Check,
  Info,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import { api, ApiError } from '../services/api';
import type { MarketLookupResponse, PricingSettings, Product } from '../types';
import {
  formatNumber,
  formatPercent,
  formatToman,
  parseNumericInput,
} from '../utils/formatters';
import { PRICING_MODE_META } from '../utils/pricing';

interface AiPricingPageProps {
  products: Product[];
  pricingSettings: PricingSettings;
  selectedProductId: string | null;
  canApply: boolean;
  onSelectProduct: (id: string) => void;
  onApplySellingPrice: (productId: string, newPrice: number, pricingResultId?: string) => Promise<void> | void;
  onOpenSettings: () => void;
}

export function AiPricingPage({
  products,
  pricingSettings,
  selectedProductId,
  canApply,
  onSelectProduct,
  onApplySellingPrice,
  onOpenSettings,
}: AiPricingPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [lookup, setLookup] = useState<MarketLookupResponse | null>(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [manualPriceInput, setManualPriceInput] = useState('');
  const [applying, setApplying] = useState(false);

  const activeProduct = useMemo(() => {
    if (selectedProductId) {
      const found = products.find((p) => p.id === selectedProductId);
      if (found) return found;
    }
    return products[0] ?? null;
  }, [products, selectedProductId]);

  const runLookup = async (product: Product, forceRefresh = false) => {
    setLoadingLookup(true);
    setLookupError('');
    try {
      const res = await api.pricing.lookup(product.id, forceRefresh);
      setLookup(res);
      setManualPriceInput(
        String(res.recommendedPrice ?? product.sellingPrice ?? product.purchasePrice)
      );
    } catch (err) {
      setLookup(null);
      setLookupError(err instanceof ApiError ? err.message : 'خطا در استعلام قیمت بازار.');
    } finally {
      setLoadingLookup(false);
    }
  };

  useEffect(() => {
    if (activeProduct) {
      setManualPriceInput(String(activeProduct.sellingPrice));
      runLookup(activeProduct, false);
    }
  }, [activeProduct?.id]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.persianName.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const effectivePrice = parseNumericInput(manualPriceInput);
  const effectiveProfit = activeProduct ? effectivePrice - activeProduct.purchasePrice : 0;
  const effectiveMargin = effectivePrice > 0 ? (effectiveProfit / effectivePrice) * 100 : 0;
  const effectiveMarkup =
    activeProduct && activeProduct.purchasePrice > 0
      ? (effectiveProfit / activeProduct.purchasePrice) * 100
      : 0;

  const adjustManualPrice = (delta: number) => {
    setManualPriceInput(String(Math.max(0, effectivePrice + delta)));
  };

  const handleApply = async () => {
    if (!activeProduct || effectivePrice <= 0) return;
    setApplying(true);
    await onApplySellingPrice(activeProduct.id, effectivePrice, lookup?.pricingResultId);
    setApplying(false);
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
            {lookup?.isDemo ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/90 bg-amber-50/85 px-3 py-1 text-[11px] font-semibold text-amber-800">
                <Info className="h-3.5 w-3.5" />
                حالت دمو — داده‌های بازار نمونه هستند
              </span>
            ) : lookup ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/90 bg-emerald-50/85 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                استعلام زنده روی سیستم میزبان
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            مقایسه قیمت خرید با دیجی‌کالا و ترب (به‌صورت مستقل)؛ هیچ قیمتی بدون تأیید اپراتور روی محصول اعمال نمی‌شود.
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

          <ul className="mt-3 max-h-[540px] space-y-1.5 overflow-y-auto pl-1">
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
          </ul>
        </GlassCard>

        {/* Analysis Panel */}
        <div className="space-y-5 lg:col-span-8">
          {activeProduct ? (
            <>
              <GlassCard strong className="p-6">
                <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sky-100/85 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                        {activeProduct.brand}
                      </span>
                      {activeProduct.model && (
                        <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] text-slate-600">
                          مدل: {activeProduct.model}
                        </span>
                      )}
                      {lookup?.fromCache && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                          از حافظه Cache
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2.5 text-xl font-bold text-slate-800">
                      {activeProduct.persianName}
                    </h2>
                    <p dir="ltr" className="mt-0.5 text-right text-sm text-slate-500">
                      {activeProduct.name}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={loadingLookup}
                    onClick={() => runLookup(activeProduct, true)}
                    className="glass-pill inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingLookup ? 'animate-spin' : ''}`} />
                    استعلام مجدد
                  </button>
                </div>

                {lookupError && (
                  <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/85 px-4 py-3 text-xs text-rose-700">
                    {lookupError}
                  </div>
                )}

                {/* Exact Section 5.3 Pricing Table Cards */}
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white/75 p-3.5">
                    <p className="text-[11px] text-slate-500">قیمت خرید فروشگاه</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-slate-800 sm:text-base">
                      {formatToman(activeProduct.purchasePrice)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/75 p-3.5">
                    <p className="text-[11px] text-slate-500">قیمت دیجی‌کالا</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-rose-700 sm:text-base">
                      {loadingLookup
                        ? '...'
                        : lookup?.digikalaPrice !== null && lookup?.digikalaPrice !== undefined
                          ? formatToman(lookup.digikalaPrice)
                          : lookup?.digikalaDisplay || 'یافت نشد'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/75 p-3.5">
                    <p className="text-[11px] text-slate-500">کمترین قیمت معتبر ترب</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-emerald-700 sm:text-base">
                      {loadingLookup
                        ? '...'
                        : lookup?.torobLowestPrice
                          ? formatToman(lookup.torobLowestPrice)
                          : lookup?.torobDisplay || 'یافت نشد'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/75 p-3.5">
                    <p className="text-[11px] text-slate-500">میانگین قیمت معتبر ترب</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-sky-700 sm:text-base">
                      {loadingLookup
                        ? '...'
                        : lookup?.torobAveragePrice
                          ? formatToman(lookup.torobAveragePrice)
                          : '—'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/75 p-3.5">
                    <p className="text-[11px] text-slate-500">بالاترین قیمت معتبر ترب</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-slate-700 sm:text-base">
                      {loadingLookup
                        ? '...'
                        : lookup?.torobHighestPrice
                          ? formatToman(lookup.torobHighestPrice)
                          : '—'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-indigo-200/75 bg-gradient-to-br from-sky-50/90 to-indigo-50/80 p-3.5">
                    <p className="text-[11px] font-medium text-indigo-700">قیمت پیشنهادی سیستم</p>
                    <p className="tabular-nums mt-1 text-sm font-bold text-[#1e2631] sm:text-base">
                      {lookup?.recommendedPrice
                        ? formatToman(lookup.recommendedPrice)
                        : 'دستی (بدون فرمول خودکار)'}
                    </p>
                  </div>
                </div>

                {lookup?.pricingNotes && (
                  <p className="mt-3 rounded-2xl bg-sky-50/65 px-4 py-2.5 text-xs leading-5 text-slate-600">
                    {lookup.pricingNotes}
                  </p>
                )}

                {/* Manual Confirmation Panel */}
                <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-white/90 bg-white/75 p-5 md:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      تعیین / تغییر دستی قیمت فروش (تومان)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={manualPriceInput}
                      onChange={(e) => setManualPriceInput(e.target.value)}
                      className="soft-input tabular-nums mt-2 w-full rounded-2xl px-4 py-2.5 text-left text-lg font-bold text-slate-800"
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

                  <div className="flex flex-col justify-between gap-3">
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-xl bg-white/80 p-2.5">
                        <p className="text-[10px] text-slate-500">سود واحد</p>
                        <p
                          className={`tabular-nums mt-0.5 font-bold ${
                            effectiveProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatNumber(effectiveProfit)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/80 p-2.5">
                        <p className="text-[10px] text-slate-500">حاشیه سود</p>
                        <p className="tabular-nums mt-0.5 flex items-center justify-center gap-0.5 font-bold text-slate-800">
                          <TrendingUp className="h-3 w-3 text-sky-600" />
                          {formatPercent(effectiveMargin)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/80 p-2.5">
                        <p className="text-[10px] text-slate-500">روی خرید</p>
                        <p className="tabular-nums mt-0.5 font-bold text-indigo-700">
                          {formatPercent(effectiveMarkup)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canApply || applying || effectivePrice <= 0}
                      onClick={handleApply}
                      className="fab-blue inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      {applying
                        ? 'در حال ثبت...'
                        : `تأیید و اعمال قیمت (${formatToman(effectivePrice)})`}
                    </button>
                  </div>
                </div>
              </GlassCard>

              {/* Validated Matched Source Listings */}
              <GlassCard className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      پیشنهادهای معتبر تطبیق‌داده‌شده
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      اقلام ناموجود و مدل‌های با مشخصات متفاوت به‌صورت خودکار حذف شده‌اند.
                    </p>
                  </div>
                  {lookup && (
                    <span className="rounded-full bg-slate-100/90 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                      موتور تطبیق: {lookup.aiProvider}
                    </span>
                  )}
                </div>

                {lookup && lookup.sources.length > 0 ? (
                  <div className="mt-4 space-y-2.5">
                    {lookup.sources.map((src, idx) => (
                      <div
                        key={`${src.source}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/80 bg-white/60 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-800">{src.sourceLabel}</span>
                            <span className="rounded-full bg-sky-100/80 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                              تطابق {formatNumber(src.matchScore)}٪
                            </span>
                            {src.isDemo && (
                              <span className="rounded-full bg-amber-100/85 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                دمو
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {src.matchedTitle}
                          </p>
                        </div>
                        <span className="tabular-nums font-bold text-slate-800">
                          {formatToman(src.priceToman)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-300/80 bg-white/45 p-6 text-center text-xs text-slate-500">
                    {loadingLookup ? 'در حال بررسی منابع...' : 'هیچ پیشنهاد معتبری یافت نشد.'}
                  </div>
                )}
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
