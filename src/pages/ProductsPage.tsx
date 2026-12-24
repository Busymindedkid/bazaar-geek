import {
  FileSpreadsheet,
  Minus,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ExcelImportModal } from '../components/ExcelImportModal';
import { GlassCard } from '../components/GlassCard';
import type { ExcelConfirmResponse, Product } from '../types';
import { formatNumber, formatToman, getStockStatus } from '../utils/formatters';

interface ProductsPageProps {
  products: Product[];
  canCreate: boolean;
  canDelete: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
  onOpenPricing: (productId: string) => void;
  onOpenSale: (productId: string) => void;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

export function ProductsPage({
  products,
  canCreate,
  canDelete,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onAdjustStock,
  onOpenPricing,
  onOpenSale,
  onRefresh,
  onNotify,
}: ProductsPageProps) {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [excelOpen, setExcelOpen] = useState(false);

  const brands = useMemo(() => {
    const unique = new Set(products.map((p) => p.brand));
    return ['all', ...Array.from(unique)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        p.persianName.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term);

      const matchesBrand = brandFilter === 'all' || p.brand === brandFilter;

      const status = getStockStatus(p.stock, p.lowStockThreshold);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'in_stock' && status.tone === 'success') ||
        (stockFilter === 'low_stock' && status.tone === 'warning') ||
        (stockFilter === 'out_of_stock' && status.tone === 'danger');

      return matchesSearch && matchesBrand && matchesStock;
    });
  }, [products, search, brandFilter, stockFilter]);

  const summary = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
    const outCount = products.filter((p) => p.stock === 0).length;
    return { totalUnits, lowCount, outCount };
  }, [products]);

  return (
    <main className="animate-fade-in mx-auto w-full max-w-6xl px-5 pt-6 pb-14 sm:px-9">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1e2631] sm:text-[28px]">
            مدیریت محصولات
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            جستجو، ویرایش قیمت، کنترل سریع موجودی انبار و بررسی سود هر کالا.
          </p>
        </div>

        {canCreate && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setExcelOpen(true)}
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-white/95"
            >
              <FileSpreadsheet className="h-4 w-4" />
              ورود از اکسل
            </button>
            <button
              type="button"
              onClick={onAddProduct}
              className="fab-blue inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.02]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              اضافه کردن محصول
            </button>
          </div>
        )}
      </div>

      {/* Lightweight Summary Pills */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">تعداد کل محصولات</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-800">
            {formatNumber(products.length)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">موجودی کل انبار</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-sky-700">
            {formatNumber(summary.totalUnits)} عدد
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">موجودی رو به اتمام</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-amber-600">
            {formatNumber(summary.lowCount)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">کالاهای ناموجود</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-rose-600">
            {formatNumber(summary.outCount)}
          </p>
        </GlassCard>
      </div>

      {/* Filter Bar */}
      <GlassCard className="mt-5 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام، برند یا کد کالا..."
              className="soft-input w-full rounded-full py-2.5 pr-10 pl-4 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="فیلتر برند"
              className="soft-input rounded-full px-4 py-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">همه برندها</option>
              {brands
                .filter((b) => b !== 'all')
                .map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockFilter)}
              aria-label="فیلتر وضعیت موجودی"
              className="soft-input rounded-full px-4 py-2.5 text-xs font-medium text-slate-700"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="in_stock">موجود</option>
              <option value="low_stock">موجودی کم</option>
              <option value="out_of_stock">ناموجود</option>
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Responsive Table (Desktop) + Cards (Mobile) */}
      <GlassCard className="mt-5 overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            هیچ محصولی مطابق جستجو یا فیلتر انتخاب‌شده پیدا نشد.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200/75 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-4">نام محصول</th>
                    <th className="px-4 py-4">برند</th>
                    <th className="px-4 py-4">قیمت خرید</th>
                    <th className="px-4 py-4">قیمت فروش</th>
                    <th className="px-4 py-4">سود هر واحد</th>
                    <th className="px-4 py-4 text-center">موجودی</th>
                    <th className="px-4 py-4 text-center">وضعیت</th>
                    <th className="px-5 py-4 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/55">
                  {filteredProducts.map((product) => {
                    const profit = product.sellingPrice - product.purchasePrice;
                    const status = getStockStatus(product.stock, product.lowStockThreshold);
                    const badgeClass =
                      status.tone === 'success'
                        ? 'bg-emerald-100/85 text-emerald-700'
                        : status.tone === 'warning'
                          ? 'bg-amber-100/85 text-amber-700'
                          : 'bg-rose-100/85 text-rose-700';

                    return (
                      <tr
                        key={product.id}
                        className="transition-colors hover:bg-white/55"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-800">
                            {product.persianName}
                          </div>
                          <div
                            dir="ltr"
                            className="mt-0.5 text-right text-xs text-slate-500"
                          >
                            {product.name} · {product.sku}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {product.brand}
                          </span>
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 text-slate-600">
                          {formatToman(product.purchasePrice)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                          {formatToman(product.sellingPrice)}
                        </td>
                        <td
                          className={`tabular-nums whitespace-nowrap px-4 py-3.5 font-semibold ${
                            profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatToman(profit)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAdjustStock(product.id, -1)}
                              disabled={product.stock <= 0}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 bg-white/75 text-slate-600 transition-colors hover:bg-white disabled:opacity-40"
                              aria-label="کاهش موجودی"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="tabular-nums min-w-[2.2rem] text-center font-bold text-slate-800">
                              {formatNumber(product.stock)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAdjustStock(product.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 bg-white/75 text-slate-600 transition-colors hover:bg-white"
                              aria-label="افزایش موجودی"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenPricing(product.id)}
                              title="دستیار قیمت‌گذاری"
                              className="rounded-full p-2 text-indigo-600 transition-colors hover:bg-indigo-50"
                            >
                              <Sparkles className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenSale(product.id)}
                              disabled={product.stock <= 0}
                              title="ثبت فروش"
                              className="rounded-full p-2 text-sky-600 transition-colors hover:bg-sky-50 disabled:opacity-35"
                            >
                              <ShoppingBag className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              disabled={!canCreate}
                              title="ویرایش"
                              className="rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-35"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(product)}
                              disabled={!canDelete}
                              title="حذف"
                              className="rounded-full p-2 text-rose-500 transition-colors hover:bg-rose-50 disabled:opacity-35"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile/Tablet Cards */}
            <div className="divide-y divide-slate-200/60 lg:hidden">
              {filteredProducts.map((product) => {
                const profit = product.sellingPrice - product.purchasePrice;
                const status = getStockStatus(product.stock, product.lowStockThreshold);
                const badgeClass =
                  status.tone === 'success'
                    ? 'bg-emerald-100/85 text-emerald-700'
                    : status.tone === 'warning'
                      ? 'bg-amber-100/85 text-amber-700'
                      : 'bg-rose-100/85 text-rose-700';

                return (
                  <div key={product.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">{product.persianName}</p>
                        <p dir="ltr" className="mt-0.5 text-right text-xs text-slate-500">
                          {product.name} · {product.brand}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/60 p-3 text-xs">
                      <div>
                        <p className="text-slate-500">خرید</p>
                        <p className="tabular-nums mt-0.5 font-medium text-slate-700">
                          {formatNumber(product.purchasePrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">فروش</p>
                        <p className="tabular-nums mt-0.5 font-semibold text-slate-800">
                          {formatNumber(product.sellingPrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">سود واحد</p>
                        <p
                          className={`tabular-nums mt-0.5 font-semibold ${
                            profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatNumber(profit)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">موجودی:</span>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(product.id, -1)}
                          disabled={product.stock <= 0}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-600 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="tabular-nums min-w-[1.8rem] text-center text-sm font-bold text-slate-800">
                          {formatNumber(product.stock)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(product.id, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-600"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenPricing(product.id)}
                          className="rounded-full bg-indigo-50/90 p-2 text-indigo-600"
                          aria-label="قیمت‌گذاری"
                        >
                          <Sparkles className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSale(product.id)}
                          disabled={product.stock <= 0}
                          className="rounded-full bg-sky-50/90 p-2 text-sky-600 disabled:opacity-40"
                          aria-label="فروش"
                        >
                          <ShoppingBag className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditProduct(product)}
                          className="rounded-full bg-slate-100/90 p-2 text-slate-600"
                          aria-label="ویرایش"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(product)}
                          className="rounded-full bg-rose-50/90 p-2 text-rose-600"
                          aria-label="حذف"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </GlassCard>

      <ExcelImportModal
        open={excelOpen}
        onClose={() => setExcelOpen(false)}
        onError={(msg) => onNotify('error', 'خطا در ورود فایل Excel', msg)}
        onImported={(res: ExcelConfirmResponse) => {
          onNotify(
            'success',
            'ورود از اکسل انجام شد',
            `${formatNumber(res.inserted_count)} ثبت شد، ${formatNumber(res.skipped_duplicate_count)} تکراری رد شد.`
          );
          onRefresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="حذف محصول از انبار"
        description={
          pendingDelete
            ? `آیا از حذف «${pendingDelete.persianName}» مطمئن هستید؟ این تغییر در حافظه محلی ذخیره می‌شود.`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteProduct(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
      />
    </main>
  );
}
