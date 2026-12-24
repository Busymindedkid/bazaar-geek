import {
  Home,
  Package,
  ReceiptText,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AuthUser, PageId } from '../types';
import { AccountPopover } from './AccountPopover';

interface AppHeaderProps {
  user: AuthUser;
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
  totalProducts: number;
  totalSales: number;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'خانه', icon: Home },
  { id: 'products', label: 'محصولات', icon: Package },
  { id: 'ai-pricing', label: 'قیمت‌گذاری هوشمند', icon: Sparkles },
  { id: 'customers', label: 'مشتری‌ها', icon: Users },
  { id: 'sales', label: 'تاریخچه فروش', icon: ReceiptText },
];

export function AppHeader({
  user,
  activePage,
  onNavigate,
  onLogout,
  totalProducts,
  totalSales,
}: AppHeaderProps) {
  const isHome = activePage === 'home';

  return (
    <header className="w-full px-5 pt-5 pb-2 sm:px-10 sm:pt-7">
      <div className={`mx-auto grid ${isHome ? 'max-w-7xl' : 'max-w-6xl'} grid-cols-3 items-center gap-3`}>
        {/* Right in RTL: Account button matching the reference */}
        <div className="justify-self-start">
          <AccountPopover
            user={user}
            onLogout={onLogout}
            totalProducts={totalProducts}
            totalSales={totalSales}
          />
        </div>

        {/* Center: Bazaar Geek wordmark dead-center */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="justify-self-center text-center transition-opacity hover:opacity-80 focus:outline-none"
          aria-label="بازگشت به صفحه اصلی Bazaar Geek"
        >
          <span
            dir="ltr"
            className="inline-block whitespace-nowrap text-[22px] font-bold tracking-tight text-[#1e2631] sm:text-[29px]"
          >
            Bazaar Geek
          </span>
        </button>

        {/* Left in RTL: Settings button matching the reference */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="group flex items-center gap-2.5 justify-self-end rounded-full transition-opacity hover:opacity-90 focus:outline-none"
          aria-label="تنظیمات"
        >
          <span
            className={`hidden text-[15px] font-medium transition-colors sm:inline ${
              activePage === 'settings' ? 'text-[#4c6ef5]' : 'text-slate-700'
            }`}
          >
            تنظیمات
          </span>
          <span
            className={`glass-pill flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-[1.03] ${
              activePage === 'settings'
                ? 'border-sky-300/90 text-[#4c6ef5]'
                : 'text-slate-700'
            }`}
          >
            <Settings className="h-[19px] w-[19px]" strokeWidth={1.6} />
          </span>
        </button>
      </div>

      {/* Subtle floating pill nav bar ONLY on sub-pages, keeping Home ultra-minimal like the reference */}
      {!isHome && (
        <nav
          aria-label="منوی اصلی"
          className="mx-auto mt-5 flex max-w-6xl justify-center"
        >
          <div className="glass-pill no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-all sm:px-4 sm:text-[13px] ${
                    isActive
                      ? 'bg-white/95 text-[#2c52b8] shadow-[0_4px_14px_rgba(78,125,204,0.16)]'
                      : 'text-slate-600 hover:bg-white/45 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={isActive ? 2.1 : 1.75} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
