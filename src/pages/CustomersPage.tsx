import {
  ChevronLeft,
  Phone,
  Search,
  ShoppingBag,
  TrendingUp,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { CustomerDetailModal } from '../components/CustomerDetailModal';
import { GlassCard } from '../components/GlassCard';
import type { NewCustomerInput } from '../hooks/useBazaarStore';
import type { CustomerCategory, CustomerSummary } from '../types';
import {
  formatNumber,
  formatToman,
  toPersianDigits,
} from '../utils/formatters';

interface CustomersPageProps {
  customers: CustomerSummary[];
  onAddCustomer: (input: NewCustomerInput) => unknown;
}

const CATEGORY_BADGES: Record<CustomerCategory, string> = {
  VIP: 'bg-indigo-100/90 text-indigo-700 border-indigo-200/80',
  وفادار: 'bg-sky-100/90 text-sky-700 border-sky-200/80',
  عادی: 'bg-slate-100/90 text-slate-700 border-slate-200/80',
  جدید: 'bg-emerald-100/90 text-emerald-700 border-emerald-200/80',
};

export function CustomersPage({ customers, onAddCustomer }: CustomersPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CustomerCategory>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState<CustomerCategory>('جدید');
  const [newNote, setNewNote] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchesSearch =
        !q ||
        customer.name.toLowerCase().includes(q) ||
        customer.phone.includes(q) ||
        toPersianDigits(customer.phone).includes(q) ||
        customer.category.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === 'all' || customer.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [customers, search, categoryFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const totalProfit = customers.reduce((sum, c) => sum + c.totalProfit, 0);
  const vipCount = customers.filter((c) => c.category === 'VIP').length;

  const handleAddSubmit = (event: FormEvent) => {
    event.preventDefault();
    const created = onAddCustomer({
      name: newName,
      phone: newPhone,
      category: newCategory,
      note: newNote,
    });
    if (created) {
      setNewName('');
      setNewPhone('');
      setNewCategory('جدید');
      setNewNote('');
      setShowAddForm(false);
    }
  };

  return (
    <main className="animate-fade-in mx-auto w-full max-w-6xl px-5 pt-6 pb-14 sm:px-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1e2631] sm:text-[28px]">
            مدیریت مشتری‌ها
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            مرور مشتریان فروشگاه، سود ایجادشده و تاریخچه کامل خرید هر مشتری.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="fab-blue inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02]"
        >
          <UserPlus className="h-4 w-4" />
          افزودن مشتری جدید
        </button>
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">تعداد مشتریان</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-800">
            {formatNumber(customers.length)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">مشتریان VIP</p>
          <p className="tabular-nums mt-1.5 text-xl font-bold text-indigo-700">
            {formatNumber(vipCount)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">مجموع فروش کل</p>
          <p className="tabular-nums mt-1.5 text-lg font-bold text-sky-700 sm:text-xl">
            {formatToman(totalRevenue)}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-xs text-slate-500">مجموع سود حاصل</p>
          <p className="tabular-nums mt-1.5 text-lg font-bold text-emerald-700 sm:text-xl">
            {formatToman(totalProfit)}
          </p>
        </GlassCard>
      </div>

      {/* Search & Category Filter */}
      <GlassCard className="mt-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام یا شماره تماس مشتری..."
              className="soft-input w-full rounded-full py-2.5 pr-10 pl-4 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'VIP', 'وفادار', 'عادی', 'جدید'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3.5 py-2 text-xs font-medium transition-all ${
                  categoryFilter === cat
                    ? 'bg-white/95 text-[#2d52c4] shadow-[0_4px_12px_rgba(78,125,204,0.14)]'
                    : 'bg-white/40 text-slate-600 hover:bg-white/75'
                }`}
              >
                {cat === 'all' ? 'همه' : cat}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Customer Cards Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredCustomers.map((customer) => (
          <GlassCard
            key={customer.id}
            className="flex flex-col justify-between p-5 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-800">{customer.name}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                    <Phone className="h-3.5 w-3.5" />
                    {toPersianDigits(customer.phone)}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    CATEGORY_BADGES[customer.category]
                  }`}
                >
                  {customer.category}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl bg-white/60 p-3 text-xs">
                <div>
                  <p className="flex items-center gap-1 text-slate-500">
                    <ShoppingBag className="h-3.5 w-3.5 text-sky-600" />
                    تعداد خرید
                  </p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-slate-800">
                    {formatNumber(customer.purchaseCount)}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-slate-500">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                    سود ایجادشده
                  </p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-emerald-700">
                    {formatNumber(customer.totalProfit)}
                  </p>
                </div>
                <div className="col-span-2 border-t border-slate-200/70 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">مجموع مبلغ خرید:</span>
                    <span className="tabular-nums font-bold text-slate-800">
                      {formatToman(customer.totalSpent)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCustomerId(customer.id)}
              className="mt-4 flex w-full items-center justify-between rounded-2xl border border-white/85 bg-white/75 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-[#2d52c4]"
            >
              <span>مشاهده جزئیات و تاریخچه خرید</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </GlassCard>
        ))}

        {filteredCustomers.length === 0 && (
          <GlassCard className="col-span-full p-10 text-center text-sm text-slate-500">
            مشتری مطابق جستجوی شما پیدا نشد.
          </GlassCard>
        )}
      </div>

      {/* Add Customer Modal */}
      {showAddForm &&
        createPortal(
          <div
            className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
          <div className="glass-panel-strong animate-fade-in w-full max-w-md rounded-3xl p-6 text-right">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">افزودن مشتری جدید</h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  نام و نام خانوادگی *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثلاً: رضا کریمی"
                  className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  شماره تماس *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="09120000000"
                  className="soft-input tabular-nums w-full rounded-2xl px-3.5 py-2.5 text-left text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  دسته‌بندی مشتری
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CustomerCategory)}
                  className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
                >
                  <option value="جدید">جدید</option>
                  <option value="عادی">عادی</option>
                  <option value="وفادار">وفادار</option>
                  <option value="VIP">VIP</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  یادداشت (اختیاری)
                </label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="توضیحات کوتاه درباره مشتری"
                  className="soft-input w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="fab-blue rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  ثبت مشتری
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      <CustomerDetailModal
        customer={selectedCustomer}
        onClose={() => setSelectedCustomerId(null)}
      />
    </main>
  );
}
