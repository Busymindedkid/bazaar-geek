import { Calendar, Phone, ReceiptText, ShoppingBag, TrendingUp, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { CustomerSummary } from '../types';
import {
  formatNumber,
  formatPersianDate,
  formatToman,
  toPersianDigits,
} from '../utils/formatters';

interface CustomerDetailModalProps {
  customer: CustomerSummary | null;
  onClose: () => void;
}

const CATEGORY_BADGES: Record<string, string> = {
  VIP: 'bg-indigo-100/90 text-indigo-700 border-indigo-200/80',
  وفادار: 'bg-sky-100/90 text-sky-700 border-sky-200/80',
  عادی: 'bg-slate-100/90 text-slate-700 border-slate-200/80',
  جدید: 'bg-emerald-100/90 text-emerald-700 border-emerald-200/80',
};

export function CustomerDetailModal({ customer, onClose }: CustomerDetailModalProps) {
  useEffect(() => {
    if (!customer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customer, onClose]);

  if (!customer) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel-strong animate-fade-in max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 text-right sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-800">{customer.name}</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  CATEGORY_BADGES[customer.category] ?? CATEGORY_BADGES['عادی']
                }`}
              >
                {customer.category}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 tabular-nums">
                <Phone className="h-3.5 w-3.5" />
                {toPersianDigits(customer.phone)}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                عضویت: {formatPersianDate(customer.joinedAt)}
              </span>
            </div>
            {customer.note && (
              <p className="mt-2.5 text-xs leading-5 text-slate-600">{customer.note}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-700"
            aria-label="بستن جزئیات مشتری"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/80 bg-white/65 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShoppingBag className="h-4 w-4 text-sky-600" />
              تعداد خریدها
            </div>
            <p className="tabular-nums mt-2 text-lg font-bold text-slate-800">
              {formatNumber(customer.purchaseCount)} فاکتور
            </p>
          </div>
          <div className="rounded-2xl border border-white/80 bg-white/65 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ReceiptText className="h-4 w-4 text-indigo-600" />
              مجموع خرید
            </div>
            <p className="tabular-nums mt-2 text-lg font-bold text-slate-800">
              {formatToman(customer.totalSpent)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/80 bg-white/65 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              مجموع سود ایجادشده
            </div>
            <p className="tabular-nums mt-2 text-lg font-bold text-emerald-700">
              {formatToman(customer.totalProfit)}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-bold text-slate-800">تاریخچه خریدهای این مشتری</h3>

          {customer.sales.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300/80 bg-white/45 p-6 text-center text-sm text-slate-500">
              هنوز هیچ خریدی برای این مشتری ثبت نشده است.
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {customer.sales.map((sale) => (
                <div
                  key={sale.id}
                  className="rounded-2xl border border-white/85 bg-white/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                    <div className="flex items-center gap-2">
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
                    <div className="flex items-center gap-3 text-xs">
                      <span className="tabular-nums font-semibold text-slate-800">
                        {formatToman(sale.totalAmount)}
                      </span>
                      <span className="tabular-nums rounded-full bg-emerald-100/80 px-2 py-0.5 font-medium text-emerald-700">
                        سود: {formatToman(sale.totalProfit)}
                      </span>
                    </div>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                    {sale.items.map((item, idx) => (
                      <li
                        key={`${sale.id}-${item.productId}-${idx}`}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="truncate font-medium text-slate-700">
                          <bdi>{item.productName}</bdi>{' '}
                          <span className="whitespace-nowrap text-slate-500">
                            × {formatNumber(item.quantity)}
                          </span>
                        </span>
                        <span className="tabular-nums shrink-0 text-slate-500">
                          {formatToman(item.unitSalePrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {sale.note && (
                    <p className="mt-2 text-[11px] text-slate-400">یادداشت: {sale.note}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
