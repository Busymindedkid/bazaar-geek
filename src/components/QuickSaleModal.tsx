import { ShoppingBag, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { NewSaleInput } from '../hooks/useBazaarStore';
import type { CustomerSummary, Product } from '../types';
import { formatNumber, formatToman, parseNumericInput } from '../utils/formatters';

interface QuickSaleModalProps {
  open: boolean;
  products: Product[];
  customers: CustomerSummary[];
  initialProductId?: string | null;
  onClose: () => void;
  onConfirmSale: (input: NewSaleInput) => Promise<boolean> | boolean;
}

export function QuickSaleModal({
  open,
  products,
  customers,
  initialProductId,
  onClose,
  onConfirmSale,
}: QuickSaleModalProps) {
  const [productId, setProductId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultProd =
      (initialProductId && products.find((p) => p.id === initialProductId)) ||
      products.find((p) => p.stock > 0) ||
      products[0];
    setProductId(defaultProd?.id ?? '');
    setUnitPrice(defaultProd ? String(defaultProd.sellingPrice) : '');
    setCustomerId(customers[0]?.id ?? '');
    setQuantity(1);
    setNote('');
  }, [open, initialProductId, products, customers]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedProduct = products.find((p) => p.id === productId);
  const parsedPrice = parseNumericInput(unitPrice);
  const totalAmount = parsedPrice * quantity;
  const totalProfit = selectedProduct
    ? (parsedPrice - selectedProduct.purchasePrice) * quantity
    : 0;

  const handleProductChange = (nextId: string) => {
    setProductId(nextId);
    const prod = products.find((p) => p.id === nextId);
    if (prod) {
      setUnitPrice(String(prod.sellingPrice));
      if (quantity > Math.max(1, prod.stock)) {
        setQuantity(Math.max(1, prod.stock));
      }
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    const ok = await onConfirmSale({
      productId,
      customerId,
      quantity,
      unitSalePrice: parsedPrice,
      note,
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel-strong animate-fade-in w-full max-w-lg rounded-3xl p-6 text-right sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="fab-blue flex h-11 w-11 items-center justify-center rounded-2xl text-white">
              <ShoppingBag className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">ثبت فروش نمونه</h2>
              <p className="text-xs text-slate-500">
                موجودی کالا به‌صورت خودکار کاهش و فاکتور در تاریخچه ثبت می‌شود.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-700"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              انتخاب محصول
            </label>
            <select
              value={productId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.persianName} ({product.name}) — موجودی:{' '}
                  {formatNumber(product.stock)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              انتخاب مشتری
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
            >
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} — {customer.category} ({customer.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                تعداد فروش
              </label>
              <input
                type="number"
                min={1}
                max={selectedProduct ? Math.max(1, selectedProduct.stock) : 99}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
              />
              {selectedProduct && (
                <p className="mt-1 text-[11px] text-slate-500">
                  موجودی انبار: {formatNumber(selectedProduct.stock)} عدد
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                قیمت فروش واحد (تومان)
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              یادداشت فاکتور (اختیاری)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: تسویه کارت‌خوان، تحویل حضوری"
              className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="space-y-2 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">مبلغ کل فاکتور:</span>
              <span className="tabular-nums text-sm font-bold text-slate-800">
                {formatToman(totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">سود برآوردی این فروش:</span>
              <span
                className={`tabular-nums font-bold ${
                  totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatToman(totalProfit)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-slate-200/90 bg-white/75 px-5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedProduct || selectedProduct.stock <= 0}
              className="fab-blue rounded-full px-6 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'در حال ثبت...' : 'تأیید و ثبت فروش'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
