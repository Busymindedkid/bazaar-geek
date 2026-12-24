import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { api, ApiError } from '../services/api';
import type { ExcelConfirmResponse, ExcelPreviewResponse } from '../types';
import { formatNumber } from '../utils/formatters';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (result: ExcelConfirmResponse) => void;
  onError: (message: string) => void;
}

export function ExcelImportModal({
  open,
  onClose,
  onImported,
  onError,
}: ExcelImportModalProps) {
  const [preview, setPreview] = useState<ExcelPreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<ExcelConfirmResponse | null>(null);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPreview(null);
    setResult(null);
    setLocalError('');
    setLoading(false);
    setConfirming(false);
  }, [open]);

  if (!open) return null;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLocalError('');
    setPreview(null);
    setResult(null);
    setLoading(true);
    try {
      const data = await api.products.importPreview(file);
      setPreview(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'خطا در خواندن فایل Excel.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setConfirming(true);
    setLocalError('');
    try {
      const summary = await api.products.importConfirm(preview.rows);
      setResult(summary);
      onImported(summary);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'خطا در ثبت نهایی محصولات.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setConfirming(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel-strong animate-fade-in max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6 text-right sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100/90 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">ورود محصولات از Excel (XLSX)</h2>
              <p className="text-xs text-slate-500">
                ابتدا پیش‌نمایش و خطاهای ردیف‌ها نمایش داده می‌شود؛ محصولات تکراری بازنویسی نمی‌شوند.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-white/70 hover:text-slate-700"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {localError && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/85 px-4 py-2.5 text-xs font-medium text-rose-700">
            {localError}
          </div>
        )}

        {/* Step 1: Upload */}
        {!result && (
          <div className="mt-5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-sky-200/90 bg-white/55 px-6 py-8 text-center transition-colors hover:bg-white/80">
              <Upload className="h-7 w-7 text-sky-600" />
              <span className="mt-2 text-sm font-semibold text-slate-700">
                {loading ? 'در حال پردازش فایل...' : 'انتخاب فایل Excel با فرمت .xlsx'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                ستون‌های پیشنهادی: Product Name, Brand, Model, SKU, Purchase Price, Selling Price, Stock Quantity
              </span>
              <input
                type="file"
                accept=".xlsx"
                disabled={loading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Step 2: Preview table */}
        {preview && !result && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-center text-xs sm:grid-cols-4">
              <div className="rounded-2xl bg-white/70 p-3">
                <p className="text-slate-500">کل ردیف‌ها</p>
                <p className="tabular-nums mt-1 text-base font-bold text-slate-800">
                  {formatNumber(preview.total_rows)}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/85 p-3">
                <p className="text-emerald-700">معتبر</p>
                <p className="tabular-nums mt-1 text-base font-bold text-emerald-700">
                  {formatNumber(preview.valid_count)}
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50/85 p-3">
                <p className="text-amber-700">تکراری (رد می‌شود)</p>
                <p className="tabular-nums mt-1 text-base font-bold text-amber-700">
                  {formatNumber(preview.duplicate_count)}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-50/85 p-3">
                <p className="text-rose-700">نامعتبر</p>
                <p className="tabular-nums mt-1 text-base font-bold text-rose-700">
                  {formatNumber(preview.invalid_count)}
                </p>
              </div>
            </div>

            <div className="max-h-64 overflow-auto rounded-2xl border border-white/90 bg-white/65">
              <table className="w-full text-right text-xs">
                <thead className="sticky top-0 bg-white/95 text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">ردیف</th>
                    <th className="px-3 py-2.5">نام محصول</th>
                    <th className="px-3 py-2.5">برند / مدل</th>
                    <th className="px-3 py-2.5">خرید</th>
                    <th className="px-3 py-2.5">موجودی</th>
                    <th className="px-3 py-2.5">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {preview.rows.map((row) => {
                    const badge =
                      row.status === 'valid'
                        ? { text: 'معتبر', cls: 'bg-emerald-100 text-emerald-700' }
                        : row.status === 'duplicate'
                          ? { text: 'تکراری', cls: 'bg-amber-100 text-amber-700' }
                          : { text: 'نامعتبر', cls: 'bg-rose-100 text-rose-700' };
                    return (
                      <tr key={row.row_number}>
                        <td className="tabular-nums px-3 py-2">{formatNumber(row.row_number)}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-800">{row.product_name || '—'}</div>
                          {row.errors.length > 0 && (
                            <div className="mt-0.5 text-[10px] text-rose-600">{row.errors.join(' · ')}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.brand} {row.model && `/ ${row.model}`}
                        </td>
                        <td className="tabular-nums px-3 py-2 text-slate-700">
                          {row.purchase_price !== null ? formatNumber(row.purchase_price) : '—'}
                        </td>
                        <td className="tabular-nums px-3 py-2 text-slate-700">
                          {row.stock_quantity !== null ? formatNumber(row.stock_quantity) : '—'}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                            {badge.text}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-slate-200 bg-white/75 px-5 py-2 text-xs font-medium text-slate-700"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={confirming || preview.valid_count === 0}
                onClick={handleConfirm}
                className="fab-blue rounded-full px-6 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {confirming
                  ? 'در حال ثبت...'
                  : `تأیید و ثبت ${formatNumber(preview.valid_count)} محصول معتبر`}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Final Report */}
        {result && (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">گزارش نهایی ورود فایل Excel</h3>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-2xl bg-emerald-50/90 p-3">
                <p className="text-emerald-700">ثبت‌شده</p>
                <p className="tabular-nums mt-1 text-lg font-bold text-emerald-700">
                  {formatNumber(result.inserted_count)}
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50/90 p-3">
                <p className="text-amber-700">تکراری (رد شده)</p>
                <p className="tabular-nums mt-1 text-lg font-bold text-amber-700">
                  {formatNumber(result.skipped_duplicate_count)}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-50/90 p-3">
                <p className="text-rose-700">ناموفق</p>
                <p className="tabular-nums mt-1 text-lg font-bold text-rose-700">
                  {formatNumber(result.failed_count)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="fab-blue rounded-full px-6 py-2.5 text-xs font-semibold text-white"
            >
              بستن و مشاهده محصولات
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
