import { CheckCircle2, Lock, Server, UserRound, WifiOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AmbientBackground } from '../components/AmbientBackground';
import { api, ApiError, getApiBaseUrl, setApiBaseUrl } from '../services/api';
import type { AuthUser } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [pingState, setPingState] = useState<{ ok: boolean; message: string } | null>(null);
  const [pinging, setPinging] = useState(false);

  const handlePingServer = async () => {
    setPinging(true);
    setPingState(null);
    setApiBaseUrl(serverUrl);
    try {
      const res = await api.health();
      setPingState({
        ok: true,
        message: `اتصال برقرار شد (${res.service} · حالت بازار: ${res.market_mode === 'live' ? 'زنده' : 'دمو'})`,
      });
    } catch (err) {
      setPingState({
        ok: false,
        message: err instanceof ApiError ? err.message : 'اتصال به سرور برقرار نشد.',
      });
    } finally {
      setPinging(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setApiBaseUrl(serverUrl);
    if (!username.trim() || !password) {
      setError('لطفاً نام کاربری و رمز عبور را وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const user = await api.auth.login(username.trim(), password);
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطا در ورود به حساب کاربری.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AmbientBackground>
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center px-5 py-10">
        <div className="mb-8 text-center">
          <h1 dir="ltr" className="text-[32px] font-bold tracking-tight text-[#1e2631]">
            Bazaar Geek
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            سیستم مدیریت هوشمند فروشگاه کامپیوتر
          </p>
        </div>

        <div className="glass-panel-strong animate-fade-in w-full rounded-3xl p-7 text-right">
          <h2 className="text-lg font-bold text-slate-800">ورود به سیستم</h2>
          <p className="mt-1 text-xs text-slate-500">
            برای دسترسی به اطلاعات فروشگاه، با حساب کاربری خود وارد شوید.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-2xl border border-rose-200/90 bg-rose-50/85 px-4 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                نام کاربری
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  dir="ltr"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="soft-input w-full rounded-2xl py-2.5 pr-10 pl-4 text-left text-sm text-slate-800"
                  placeholder="admin"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                رمز عبور
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="soft-input w-full rounded-2xl py-2.5 pr-10 pl-4 text-left text-sm text-slate-800"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="fab-blue mt-2 w-full rounded-full py-3 text-sm font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              {loading ? 'در حال بررسی...' : 'ورود به فروشگاه'}
            </button>
          </form>

          <div className="mt-5 rounded-2xl border border-sky-200/70 bg-sky-50/65 px-3.5 py-2.5 text-[11px] leading-5 text-slate-600">
            حساب پیش‌فرض توسعه: <code dir="ltr" className="font-semibold text-slate-800">admin</code> /{' '}
            <code dir="ltr" className="font-semibold text-slate-800">ChangeMe123!</code>
          </div>

          {/* Collapsible LAN Host Server Configuration */}
          <div className="mt-4 border-t border-slate-200/70 pt-3">
            <button
              type="button"
              onClick={() => setShowServerConfig((prev) => !prev)}
              className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-sky-700"
            >
              <Server className="h-3.5 w-3.5" />
              <span>تنظیم آدرس سرور میزبان (شبکه LAN)</span>
            </button>

            {showServerConfig && (
              <div className="mt-3 space-y-2.5 rounded-2xl bg-white/60 p-3">
                <input
                  type="text"
                  dir="ltr"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://192.168.1.10:8000"
                  className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={handlePingServer}
                  disabled={pinging}
                  className="w-full rounded-xl border border-slate-200 bg-white/85 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-white disabled:opacity-50"
                >
                  {pinging ? 'در حال تست اتصال...' : 'تست و ذخیره آدرس سرور'}
                </button>
                {pingState && (
                  <p
                    className={`flex items-start gap-1.5 text-[11px] leading-5 ${
                      pingState.ok ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {pingState.ok ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{pingState.message}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </AmbientBackground>
  );
}
