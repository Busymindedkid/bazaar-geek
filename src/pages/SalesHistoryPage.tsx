import { Plus, ReceiptText, Search, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import type { SaleRecord } from '../types';
import {
  formatNumber,
  formatPersianDate,
  formatToman,
} from '../utils/formatters';

interface SalesHistoryPageProps {
  sales: SaleRecord[];
  onOpenNewSale: () => void;
}

export function SalesHistoryPage({ sales, onOpenNewSale }: SalesHistoryPageProps) {
  const [search, setSearch] = useState('');

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...sales].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    if (!q) return sorted;
    return sorted.filter(
      (sale) =>
        sale.invoiceNumber.toLowerCase().includes(q) ||
        sale.customerName.toLowerCase().includes(q) ||
        sale.items.some((item) => item.productName.toLowerCase().includes(q))
    );
  }, [sales, search]);

  const totalAmount = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalProfit = sales.reduce((sum, s) => sum + s.totalProfit, 0);

  return (
    <main className="animate-fade-in mx-auto w-full max-w-6xl px-5 pt-6 pb-14 sm:px-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1e2631] sm:text-[28px]">
            تاریخچه فروش
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            مشاهده فاکتورهای نمایشی ثبت‌شده، اقلام فروخته‌شده و سود هر معامله.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewSale}
          className="fab-blue inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:scale-[1.02]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          ثبت فروش جدید
        </button>
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <GlassCard className="p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <ReceiptText className="h-4 w-4 text-sky-600" />
            تعداد کل فاکتورها
          </p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-800">
            {formatNumber(sales.length)} فاکتور
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">مجموع مبلغ فروش</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-sky-700">
            {formatToman(totalAmount)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            سود خالص تجمیعی
          </p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-emerald-700">
            {formatToman(totalProfit)}
          </p>
        </GlassCard>
      </div>

      {/* Search Bar */}
      <GlassCard className="mt-5 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس شماره فاکتور، نام مشتری یا محصول..."
            className="soft-input w-full rounded-full py-2.5 pr-10 pl-4 text-sm text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </GlassCard>

      {/* Sales Table */}
      <GlassCard className="mt-5 overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            هیچ فاکتوری مطابق جستجوی شما یافت نشد.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200/75 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-4">شماره فاکتور</th>
                    <th className="px-4 py-4">مشتری</th>
                    <th className="px-4 py-4">تاریخ</th>
                    <th className="px-4 py-4">محصولات</th>
                    <th className="px-4 py-4">مبلغ کل</th>
                    <th className="px-5 py-4 text-left">سود معامله</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/55">
                  {filteredSales.map((sale) => (
                    <tr
                      key={sale.id}
                      className="transition-colors hover:bg-white/55"
                    >
                      <td className="px-5 py-4">
                        <span
                          dir="ltr"
                          className="inline-block rounded-full bg-sky-100/80 px-2.5 py-1 text-xs font-semibold text-sky-800"
                        >
                          {sale.invoiceNumber}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-800">
                        {sale.customerName}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        {formatPersianDate(sale.date)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="space-y-1">
                          {sale.items.map((item, idx) => (
                            <p
                              key={`${sale.id}-${item.productId}-${idx}`}
                              className="text-xs text-slate-700"
                            >
                              <span dir="ltr" className="font-medium">
                                {item.productName}
                              </span>{' '}
                              <span className="text-slate-500">
                                × {formatNumber(item.quantity)}
                              </span>
                            </p>
                          ))}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-4 font-semibold text-slate-800">
                        {formatToman(sale.totalAmount)}
                      </td>
                      <td className="tabular-nums px-5 py-4 text-left font-bold text-emerald-700">
                        {formatToman(sale.totalProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-200/60 md:hidden">
              {filteredSales.map((sale) => (
                <div key={sale.id} className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="rounded-full bg-sky-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800"
                    >
                      {sale.invoiceNumber}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatPersianDate(sale.date)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-800">{sale.customerName}</p>
                  <div className="space-y-1 rounded-2xl bg-white/60 p-3 text-xs text-slate-700">
                    {sale.items.map((item, idx) => (
                      <p key={`${sale.id}-${item.productId}-${idx}`}>
                        {item.productName} × {formatNumber(item.quantity)}
                      </p>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="tabular-nums font-semibold text-slate-800">
                      مبلغ: {formatToman(sale.totalAmount)}
                    </span>
                    <span className="tabular-nums rounded-full bg-emerald-100/80 px-2.5 py-0.5 font-semibold text-emerald-700">
                      سود: {formatToman(sale.totalProfit)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </GlassCard>
    </main>
  );
}
