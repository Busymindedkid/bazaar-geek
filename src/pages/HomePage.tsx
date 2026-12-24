import {
  FileText,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PageId, Product } from '../types';
import { formatNumber, formatToman, getStockStatus } from '../utils/formatters';

interface HomePageProps {
  products: Product[];
  onNavigate: (page: PageId) => void;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onOpenPricing: (productId: string) => void;
  onOpenSale: (productId: string) => void;
}

export function HomePage({
  products,
  onNavigate,
  onAddProduct,
  onEditProduct,
  onOpenPricing,
  onOpenSale,
}: HomePageProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === 'Escape') {
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleShortcut);
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return products.slice(0, 5);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.persianName.toLowerCase().includes(trimmed) ||
          p.brand.toLowerCase().includes(trimmed) ||
          p.sku.toLowerCase().includes(trimmed) ||
          p.category.toLowerCase().includes(trimmed)
      )
      .slice(0, 6);
  }, [products, query]);

  const showDropdown = focused || query.trim().length > 0;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-5 pt-6 pb-8 sm:px-10 sm:pb-11">
      {/* Center Search Focus Area */}
      <section className="flex flex-1 flex-col items-center justify-center py-12 sm:py-16">
        <h1 className="mb-7 text-center text-[28px] font-bold tracking-tight text-[#1e2631] sm:text-[38px]">
          اسم محصول را وارد کنید
        </h1>

        <div ref={searchBoxRef} className="relative w-full max-w-[540px]">
          <div className="glass-search flex h-[62px] items-center gap-3 rounded-full px-7 transition-all duration-200 sm:h-[68px] sm:px-9">
            <Search
              className="h-[22px] w-[22px] shrink-0 text-slate-500"
              strokeWidth={1.7}
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setFocused(true);
              }}
              placeholder="جستجو"
              aria-label="جستجوی محصول"
              className="w-full bg-transparent text-[17px] text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-[18px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700"
                aria-label="پاک کردن جستجو"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Live Glass Search Results */}
          {showDropdown && (
            <div className="glass-panel-strong animate-fade-in absolute top-[76px] right-0 left-0 z-40 overflow-hidden rounded-3xl p-2 sm:top-[82px]">
              <div className="flex items-center justify-between px-3.5 py-2 text-[11px] font-medium text-slate-500">
                <span>
                  {query.trim()
                    ? `${formatNumber(filteredProducts.length)} نتیجه یافت شد`
                    : 'محصولات پرجستجو برای شروع سریع'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="text-sky-700 transition-colors hover:text-sky-900"
                >
                  مشاهده همه
                </button>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    محصولی با این نام پیدا نشد.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFocused(false);
                      onAddProduct();
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-100/90 px-4 py-1.5 text-xs font-medium text-sky-800 transition-colors hover:bg-sky-200/80"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    ثبت محصول جدید
                  </button>
                </div>
              ) : (
                <ul className="max-h-[340px] space-y-1 overflow-y-auto">
                  {filteredProducts.map((product) => {
                    const status = getStockStatus(product.stock, product.lowStockThreshold);
                    const badgeClass =
                      status.tone === 'success'
                        ? 'bg-emerald-100/85 text-emerald-700'
                        : status.tone === 'warning'
                          ? 'bg-amber-100/85 text-amber-700'
                          : 'bg-rose-100/85 text-rose-700';

                    return (
                      <li
                        key={product.id}
                        className="group rounded-2xl px-3.5 py-2.5 transition-colors hover:bg-white/75"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <button
                            type="button"
                            onClick={() => onOpenPricing(product.id)}
                            className="min-w-0 flex-1 text-right focus:outline-none"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-slate-800">
                                {product.persianName}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                              >
                                {status.label} ({formatNumber(product.stock)})
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
                              <span dir="ltr" className="font-medium text-slate-600">
                                {product.name}
                              </span>
                              <span>•</span>
                              <span className="tabular-nums font-semibold text-slate-700">
                                {formatToman(product.sellingPrice)}
                              </span>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenPricing(product.id)}
                              title="بررسی در دستیار قیمت‌گذاری هوشمند"
                              className="inline-flex items-center gap-1 rounded-full bg-indigo-50/90 px-2.5 py-1.5 text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-100"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              قیمت‌گذاری
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenSale(product.id)}
                              disabled={product.stock <= 0}
                              title="ثبت فروش سریع"
                              className="inline-flex items-center gap-1 rounded-full bg-sky-50/90 px-2.5 py-1.5 text-[11px] font-medium text-sky-700 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              فروش
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              title="ویرایش محصول"
                              className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
                              aria-label={`ویرایش ${product.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Floating Actions matching reference positions in RTL */}
      <section className="flex flex-col-reverse items-stretch justify-between gap-6 sm:flex-row sm:items-end">
        {/* Bottom-right in RTL: Add Product label + Blue Gradient Circle FAB */}
        <div className="flex items-center justify-end gap-3.5 sm:justify-start">
          <button
            type="button"
            onClick={onAddProduct}
            className="group flex items-center gap-3.5 rounded-full focus:outline-none"
          >
            <span className="fab-blue flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform duration-200 group-hover:scale-105 sm:h-[52px] sm:w-[52px]">
              <Plus className="h-6 w-6" strokeWidth={1.7} />
            </span>
            <span className="text-[16px] font-medium text-[#1e2631] transition-colors group-hover:text-[#3f64d8] sm:text-[17px]">
              اضافه کردن محصول
            </span>
          </button>
        </div>

        {/* Bottom-left in RTL: Management circular pencil trigger + Frosted Glass Card */}
        <div className="flex flex-col items-end gap-2.5">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="group flex items-center gap-2.5 rounded-full focus:outline-none"
            aria-expanded={menuOpen}
          >
            <span className="text-[15px] font-medium text-[#1e2631]">مدیریت</span>
            <span className="glass-pill flex h-11 w-11 items-center justify-center rounded-full text-slate-700 transition-transform duration-200 group-hover:scale-[1.04]">
              <Pencil className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </span>
          </button>

          {menuOpen && (
            <div className="glass-panel animate-fade-in w-full max-w-[238px] overflow-hidden rounded-2xl p-1.5">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-white/75 hover:text-slate-900"
              >
                <span>مشاهده محصولات</span>
                <FileText className="h-[18px] w-[18px] text-slate-600" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-white/75 hover:text-slate-900"
              >
                <span>مشاهده مشتری‌ها</span>
                <Users className="h-[18px] w-[18px] text-slate-600" strokeWidth={1.6} />
              </button>

              <div className="mx-3 my-1 h-px bg-slate-200/75" />

              <button
                type="button"
                onClick={() => onNavigate('ai-pricing')}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-white/75 hover:text-[#2f56cc]"
              >
                <span>دستیار قیمت‌گذاری</span>
                <Sparkles className="h-[16px] w-[16px] text-indigo-500" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sales')}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-white/75 hover:text-slate-900"
              >
                <span>تاریخچه فروش</span>
                <ReceiptText className="h-[16px] w-[16px] text-sky-600" strokeWidth={1.7} />
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
