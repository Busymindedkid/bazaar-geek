import { PackagePlus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ProductInput } from '../hooks/useBazaarStore';
import type { Product } from '../types';
import { formatToman, parseNumericInput } from '../utils/formatters';

interface ProductModalProps {
  open: boolean;
  editingProduct: Product | null;
  onClose: () => void;
  onSave: (data: ProductInput, editingId?: string) => Promise<void> | void;
}

const DEFAULT_CATEGORIES = [
  'ماوس و تجهیزات گیمینگ',
  'کیبورد مکانیکال',
  'حافظه و ذخیره‌سازی',
  'تجهیزات شبکه',
  'مانیتور',
  'صدا و هدست',
  'خنک‌کننده و کیس',
  'لوازم جانبی استریم',
];

export function ProductModal({
  open,
  editingProduct,
  onClose,
  onSave,
}: ProductModalProps) {
  const [name, setName] = useState('');
  const [persianName, setPersianName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [sku, setSku] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [stock, setStock] = useState('5');
  const [lowStockThreshold, setLowStockThreshold] = useState('3');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (editingProduct) {
      setName(editingProduct.name);
      setPersianName(editingProduct.persianName);
      setBrand(editingProduct.brand);
      setModel(editingProduct.model);
      setCategory(editingProduct.category);
      setSku(editingProduct.sku);
      setSpecifications(editingProduct.specifications);
      setPurchasePrice(String(editingProduct.purchasePrice));
      setSellingPrice(String(editingProduct.sellingPrice));
      setStock(String(editingProduct.stock));
      setLowStockThreshold(String(editingProduct.lowStockThreshold));
    } else {
      setName('');
      setPersianName('');
      setBrand('');
      setModel('');
      setCategory(DEFAULT_CATEGORIES[0]);
      setSku('');
      setSpecifications('');
      setPurchasePrice('');
      setSellingPrice('');
      setStock('5');
      setLowStockThreshold('3');
    }
  }, [open, editingProduct]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const parsedPurchase = parseNumericInput(purchasePrice);
  const parsedSelling = parseNumericInput(sellingPrice);
  const unitProfit = parsedSelling - parsedPurchase;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!persianName.trim() || !name.trim()) {
      setError('لطفاً هم نام فارسی و هم نام انگلیسی/مدل محصول را وارد کنید.');
      return;
    }
    if (parsedPurchase <= 0 || parsedSelling < 0) {
      setError('قیمت خرید باید بیشتر از صفر و قیمت فروش غیرمنفی باشد.');
      return;
    }
    setSaving(true);
    await onSave(
      {
        name,
        persianName,
        brand,
        model,
        category,
        sku,
        specifications,
        purchasePrice: parsedPurchase,
        sellingPrice: parsedSelling,
        stock: Math.max(0, Math.floor(parseNumericInput(stock))),
        lowStockThreshold: Math.max(1, Math.floor(parseNumericInput(lowStockThreshold) || 3)),
      },
      editingProduct?.id
    );
    setSaving(false);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel-strong animate-fade-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 text-right sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="fab-blue flex h-11 w-11 items-center justify-center rounded-2xl text-white">
              <PackagePlus className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {editingProduct ? 'ویرایش محصول' : 'اضافه کردن محصول جدید'}
              </h2>
              <p className="text-xs text-slate-500">
                اطلاعات کالا و مشخصات فنی را برای تطبیق دقیق قیمت بازار وارد کنید.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-700"
            aria-label="بستن پنجره"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/85 px-4 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                نام فارسی محصول *
              </label>
              <input
                type="text"
                value={persianName}
                onChange={(e) => setPersianName(e.target.value)}
                placeholder="مثلاً: ماوس گیمینگ لاجیتک G102"
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                نام فنی (انگلیسی) *
              </label>
              <input
                type="text"
                dir="ltr"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Logitech G102 Lightsync"
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">برند</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Logitech, Samsung, ..."
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">مدل دقیق</label>
              <input
                type="text"
                dir="ltr"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="G102 / K552 / 990 EVO"
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">دسته‌بندی</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
              >
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">کد کالا (SKU)</label>
              <input
                type="text"
                dir="ltr"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="BG-1020"
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                قیمت خرید (تومان) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                placeholder="920000"
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                قیمت فروش (تومان)
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="1150000"
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">موجودی فعلی</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">آستانه هشدار موجودی</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                مشخصات فنی (برای تطبیق دقیق‌تر بازار — مثلاً: 1TB NVMe PCIe 4.0)
              </label>
              <input
                type="text"
                dir="ltr"
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                placeholder="1TB, DDR4 3200MHz, RGB, 8000 DPI..."
                className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
              />
            </div>
          </div>

          {parsedPurchase > 0 && parsedSelling > 0 && (
            <div className="flex items-center justify-between rounded-2xl border border-sky-200/75 bg-sky-50/70 px-4 py-3 text-xs">
              <span className="text-slate-600">سود برآوردی هر واحد:</span>
              <span
                className={`tabular-nums font-bold ${
                  unitProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatToman(unitProfit)}
              </span>
            </div>
          )}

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
              disabled={saving}
              className="fab-blue rounded-full px-6 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-50"
            >
              {saving ? 'در حال ذخیره...' : editingProduct ? 'ذخیره تغییرات' : 'افزودن محصول'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
