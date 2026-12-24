import { RotateCcw, ShieldCheck, Store, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface AccountPopoverProps {
  onResetDemoData: () => void;
  totalProducts: number;
  totalSales: number;
}

export function AccountPopover({
  onResetDemoData,
  totalProducts,
  totalSales,
}: AccountPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group flex items-center gap-2.5 rounded-full transition-opacity hover:opacity-90 focus:outline-none"
        aria-expanded={open}
        aria-label="حساب کاربری"
      >
        <span className="glass-pill flex h-11 w-11 items-center justify-center rounded-full bg-sky-100/55 text-slate-700 transition-transform duration-200 group-hover:scale-[1.03]">
          <UserRound className="h-[19px] w-[19px]" strokeWidth={1.6} />
        </span>
        <span className="hidden text-[15px] font-medium text-slate-700 sm:inline">
          حساب کاربری
        </span>
      </button>

      {open && (
        <div className="glass-panel-strong animate-fade-in absolute top-14 right-0 z-50 w-72 rounded-3xl p-4 text-right">
          <div className="flex items-center gap-3 pb-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-200/80 to-indigo-200/70 text-slate-700">
              <Store className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">
                فروشگاه بازار گیک
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
                حالت نمایشی (بدون ورود واقعی)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-y border-slate-200/70 py-3 text-center">
            <div className="rounded-2xl bg-white/60 px-2 py-2">
              <p className="tabular-nums text-base font-bold text-slate-800">
                {totalProducts.toLocaleString('fa-IR')}
              </p>
              <p className="text-[11px] text-slate-500">کالای ثبت‌شده</p>
            </div>
            <div className="rounded-2xl bg-white/60 px-2 py-2">
              <p className="tabular-nums text-base font-bold text-slate-800">
                {totalSales.toLocaleString('fa-IR')}
              </p>
              <p className="text-[11px] text-slate-500">فاکتور نمایشی</p>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            تمامی اطلاعات در حافظه محلی مرورگر (localStorage) نگهداری می‌شوند.
          </p>

          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              setOpen(false);
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/75 px-3 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100/80"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی داده‌های نمایشی
          </button>
        </div>
      )}
    </div>
  );
}
