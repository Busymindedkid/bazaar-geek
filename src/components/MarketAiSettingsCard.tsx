import { Bot, CheckCircle2, Globe, KeyRound, PlugZap, Save, ShieldCheck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GlassCard } from './GlassCard';
import { api, ApiError } from '../services/api';
import type { AiProvider, MarketAiSettings, MarketDataMode } from '../types';

interface MarketAiSettingsCardProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const PROVIDER_PRESETS = [
  {
    label: 'Gemini (API)',
    provider: 'openai_compatible' as AiProvider,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
  },
  {
    label: 'OpenAI',
    provider: 'openai_compatible' as AiProvider,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    label: 'OpenRouter',
    provider: 'openai_compatible' as AiProvider,
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.0-flash-001',
  },
  {
    label: 'Ollama محلی',
    provider: 'ollama' as AiProvider,
    baseUrl: 'http://127.0.0.1:11434',
    model: 'qwen2.5:3b',
  },
];

export function MarketAiSettingsCard({ onNotify }: MarketAiSettingsCardProps) {
  const [loaded, setLoaded] = useState<MarketAiSettings | null>(null);
  const [marketMode, setMarketMode] = useState<MarketDataMode>('mock');
  const [cacheTtl, setCacheTtl] = useState(30);
  const [provider, setProvider] = useState<AiProvider>('rules');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [clearSavedKey, setClearSavedKey] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    api.systemSettings
      .getMarketAi()
      .then((data) => {
        if (!active) return;
        setLoaded(data);
        setMarketMode(data.marketDataMode);
        setCacheTtl(data.marketCacheTtlMinutes);
        setProvider(data.aiAgentProvider);
        setBaseUrl(data.aiAgentBaseUrl);
        setModel(data.aiAgentModel);
      })
      .catch((err) => {
        if (active) {
          onNotify('error', 'خطا در دریافت تنظیمات منبع قیمت و AI', err instanceof ApiError ? err.message : undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.systemSettings.testAi({
        ai_agent_provider: provider,
        ai_agent_base_url: baseUrl,
        ai_agent_model: model,
        ai_agent_api_key: apiKeyInput.trim() || null,
      });
      setTestResult({ ok: res.ok, message: res.message });
      onNotify(res.ok ? 'success' : 'error', res.ok ? 'تست اتصال موفق بود' : 'تست اتصال ناموفق بود', res.message);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'خطا در تست اتصال.';
      setTestResult({ ok: false, message: msg });
      onNotify('error', 'خطا در تست اتصال', msg);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await api.systemSettings.saveMarketAi({
        market_data_mode: marketMode,
        market_cache_ttl_minutes: Math.max(1, Math.min(1440, Number(cacheTtl) || 30)),
        ai_agent_provider: provider,
        ai_agent_base_url: baseUrl,
        ai_agent_model: model,
        ai_agent_api_key: clearSavedKey ? '' : apiKeyInput.trim() ? apiKeyInput.trim() : null,
      });
      setLoaded(saved);
      setApiKeyInput('');
      setClearSavedKey(false);
      onNotify('success', 'تنظیمات منبع قیمت و AI ذخیره شد', 'بدون نیاز به تغییر فایل .env اعمال گردید.');
    } catch (err) {
      onNotify('error', 'خطا در ذخیره تنظیمات', err instanceof ApiError ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassCard className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-100/90 text-indigo-700">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">تنظیمات منبع قیمت و AI</h2>
            <p className="text-[11px] text-slate-500">
              فقط قابل مشاهده و ویرایش توسط مدیر سیستم (Admin) — ذخیره امن روی سیستم میزبان.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50/90 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Admin
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Market Source Mode */}
        <div className="space-y-3 rounded-2xl border border-white/85 bg-white/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Globe className="h-4 w-4 text-sky-600" />
            منبع دریافت قیمت بازار
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMarketMode('mock')}
              className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                marketMode === 'mock'
                  ? 'border-sky-300 bg-white text-sky-800 shadow-sm'
                  : 'border-transparent bg-white/45 text-slate-600 hover:bg-white/75'
              }`}
            >
              دمو (Mock / آفلاین)
            </button>
            <button
              type="button"
              onClick={() => setMarketMode('live')}
              className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                marketMode === 'live'
                  ? 'border-emerald-300 bg-white text-emerald-800 shadow-sm'
                  : 'border-transparent bg-white/45 text-slate-600 hover:bg-white/75'
              }`}
            >
              زنده (ترب و دیجی‌کالا)
            </button>
          </div>

          <p className="text-[11px] leading-5 text-slate-500">
            {marketMode === 'mock'
              ? 'داده‌های نمایشی ایمن برای تست و ارائه بدون ارسال درخواست به اینترنت.'
              : 'استعلام مودبانه و دارای Rate Limit مستقیم از اینترنت سیستم میزبان. در صورت عدم دسترسی یا تغییر ساختار سایت، وضعیت «نامشخص» برمی‌گردد.'}
          </p>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              مدت نگهداری Cache قیمت (دقیقه)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              value={cacheTtl}
              onChange={(e) => setCacheTtl(Number(e.target.value) || 30)}
              className="soft-input tabular-nums w-32 rounded-xl px-3 py-2 text-sm text-slate-800"
            />
          </div>
        </div>

        {/* AI Provider Settings */}
        <div className="space-y-3 rounded-2xl border border-white/85 bg-white/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            ارائه‌دهنده هوش مصنوعی (برای تطبیق موارد مبهم)
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'rules', label: 'قوانین آفلاین' },
                { id: 'ollama', label: 'Ollama محلی' },
                { id: 'openai_compatible', label: 'API ابری' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setProvider(opt.id);
                  setTestResult(null);
                }}
                className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition-all ${
                  provider === opt.id
                    ? 'border-indigo-300 bg-white text-indigo-800 shadow-sm'
                    : 'border-transparent bg-white/45 text-slate-600 hover:bg-white/75'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {provider !== 'rules' && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {PROVIDER_PRESETS.filter((p) => p.provider === provider).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setBaseUrl(preset.baseUrl);
                      setModel(preset.model);
                      setTestResult(null);
                    }}
                    className="rounded-full bg-indigo-50/90 px-2.5 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    پیش‌تنظیم: {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    آدرس سرور (Base URL)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder={provider === 'ollama' ? 'http://127.0.0.1:11434' : 'https://api.openai.com/v1'}
                    className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    نام مدل (Model)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder={provider === 'ollama' ? 'qwen2.5:3b' : 'gemini-2.5-flash'}
                    className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
                  />
                </div>
              </div>

              {provider === 'openai_compatible' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-600">
                      کلید API (روی سیستم میزبان ذخیره می‌شود)
                    </label>
                    {loaded?.hasApiKey && !clearSavedKey && (
                      <button
                        type="button"
                        onClick={() => setClearSavedKey(true)}
                        className="text-[10px] font-medium text-rose-600 hover:underline"
                      >
                        حذف کلید ذخیره‌شده ({loaded.apiKeyPreview})
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    dir="ltr"
                    value={apiKeyInput}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value);
                      if (e.target.value) setClearSavedKey(false);
                    }}
                    placeholder={
                      loaded?.hasApiKey && !clearSavedKey
                        ? `ذخیره شده: ${loaded.apiKeyPreview} (برای تغییر وارد کنید)`
                        : 'sk-... یا کلید Gemini'
                    }
                    className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
                  />
                </div>
              )}
            </>
          )}

          {provider === 'rules' && (
            <p className="rounded-xl bg-emerald-50/75 px-3 py-2 text-[11px] leading-5 text-emerald-800">
              در حالت پیش‌فرض، تطبیق نام/برند/مدل و جلوگیری از خطای مشخصات (مثل 1TB در برابر 2TB) به‌صورت ۱۰۰٪ آفلاین و بدون نیاز به API Key انجام می‌شود.
            </p>
          )}
        </div>
      </div>

      {testResult && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
            testResult.ok
              ? 'border-emerald-200 bg-emerald-50/85 text-emerald-800'
              : 'border-rose-200 bg-rose-50/85 text-rose-700'
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-white/95 disabled:opacity-50"
        >
          <PlugZap className="h-3.5 w-3.5 text-indigo-600" />
          {testing ? 'در حال تست...' : 'تست اتصال'}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="fab-blue inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات منبع و AI'}
        </button>
      </div>
    </GlassCard>
  );
}
