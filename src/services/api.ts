import type {
  AiProvider,
  AuthUser,
  CustomerCategory,
  CustomerSummary,
  ExcelConfirmResponse,
  ExcelImportRow,
  ExcelPreviewResponse,
  MarketAiSettings,
  MarketDataMode,
  MarketLookupResponse,
  MarketReferenceStrategy,
  Permission,
  PricingMode,
  PricingSettings,
  Product,
  RoundingStep,
  SaleRecord,
} from '../types';

const API_BASE_KEY = 'bazaar_geek_api_base_url';
const TOKEN_KEY = 'bazaar_geek_auth_token';
const DEFAULT_API_BASE = 'http://127.0.0.1:8000';

export function getApiBaseUrl(): string {
  try {
    const saved = window.localStorage.getItem(API_BASE_KEY);
    return (saved?.trim() || DEFAULT_API_BASE).replace(/\/+$/, '');
  } catch {
    return DEFAULT_API_BASE;
  }
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '') || DEFAULT_API_BASE;
  window.localStorage.setItem(API_BASE_KEY, cleaned);
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  skipAuthRedirect = false
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'ارتباط با سرور بک‌اند برقرار نشد. مطمئن شوید سرویس FastAPI روی سیستم میزبان اجرا شده است.',
      0
    );
  }

  if (response.status === 401 && !skipAuthRedirect) {
    setStoredToken(null);
    unauthorizedHandler?.();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const detail =
      (data && (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail))) ||
      `خطای سرور (کد ${response.status})`;
    throw new ApiError(detail, response.status);
  }

  return data as T;
}

// --- Mappers ---
function mapUser(raw: Record<string, unknown>): AuthUser {
  return {
    id: String(raw.id),
    username: String(raw.username),
    fullName: String(raw.full_name),
    isActive: Boolean(raw.is_active),
    permissions: (raw.permissions as Permission[]) ?? [],
    createdAt: String(raw.created_at),
  };
}

function mapProduct(raw: Record<string, unknown>): Product {
  return {
    id: String(raw.id),
    name: String(raw.name),
    persianName: String(raw.persian_name),
    brand: String(raw.brand),
    model: String(raw.model ?? ''),
    category: String(raw.category),
    sku: String(raw.sku ?? ''),
    specifications: String(raw.specifications ?? ''),
    purchasePrice: Number(raw.purchase_price),
    sellingPrice: Number(raw.selling_price),
    stock: Number(raw.stock),
    lowStockThreshold: Number(raw.low_stock_threshold),
    unitProfit: Number(raw.unit_profit),
    stockStatus: raw.stock_status as Product['stockStatus'],
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

function mapSale(raw: Record<string, unknown>): SaleRecord {
  const items = ((raw.items as Array<Record<string, unknown>>) ?? []).map((item) => ({
    id: item.id ? String(item.id) : undefined,
    productId: String(item.product_id),
    productName: String(item.product_name_snapshot ?? item.product_name ?? ''),
    quantity: Number(item.quantity),
    unitPurchasePrice: Number(item.purchase_price_at_sale ?? 0),
    unitSalePrice: Number(item.selling_price_at_sale ?? 0),
    lineTotal: Number(item.line_total ?? 0),
    lineProfit: Number(item.line_profit ?? 0),
  }));

  return {
    id: String(raw.id),
    invoiceNumber: String(raw.invoice_number),
    customerId: String(raw.customer_id ?? ''),
    customerName: String(raw.customer_name ?? ''),
    date: String(raw.sale_date),
    items,
    totalAmount: Number(raw.total_amount),
    totalProfit: Number(raw.total_profit),
    note: raw.note ? String(raw.note) : '',
  };
}

function mapCustomer(raw: Record<string, unknown>): CustomerSummary {
  const rawSales = (raw.sales as Array<Record<string, unknown>>) ?? [];
  return {
    id: String(raw.id),
    name: String(raw.full_name),
    phone: String(raw.phone),
    note: String(raw.note ?? ''),
    category: raw.category as CustomerCategory,
    joinedAt: String(raw.registration_date),
    firstPurchaseDate: raw.first_purchase_date ? String(raw.first_purchase_date) : null,
    lastPurchaseDate: raw.last_purchase_date ? String(raw.last_purchase_date) : null,
    purchaseCount: Number(raw.total_purchases ?? 0),
    totalSpent: Number(raw.total_purchase_amount ?? 0),
    totalProfit: Number(raw.total_profit_generated ?? 0),
    sales: rawSales.map((s) => ({
      ...mapSale(s),
      customerId: String(raw.id),
      customerName: String(raw.full_name),
    })),
  };
}

function mapPricingSettings(raw: Record<string, unknown>): PricingSettings {
  return {
    mode: raw.mode as PricingMode,
    fixedMarkupPercent: Number(raw.fixed_markup_percent),
    marketStrategy: raw.market_strategy as MarketReferenceStrategy,
    marketAdjustmentPercent: Number(raw.market_adjustment_percent),
    combinedMarkupWeight: Number(raw.combined_markup_weight),
    minMarginPercent: Number(raw.min_margin_percent),
    roundingStep: Number(raw.rounding_step) as RoundingStep,
  };
}

function mapMarketAiSettings(raw: Record<string, unknown>): MarketAiSettings {
  return {
    marketDataMode: raw.market_data_mode as MarketDataMode,
    marketCacheTtlMinutes: Number(raw.market_cache_ttl_minutes),
    aiAgentProvider: raw.ai_agent_provider as AiProvider,
    aiAgentBaseUrl: String(raw.ai_agent_base_url ?? ''),
    aiAgentModel: String(raw.ai_agent_model ?? ''),
    hasApiKey: Boolean(raw.has_api_key),
    apiKeyPreview: String(raw.api_key_preview ?? ''),
    updatedAt: String(raw.updated_at),
  };
}

function mapMarketLookup(raw: Record<string, unknown>): MarketLookupResponse {
  const sources = ((raw.sources as Array<Record<string, unknown>>) ?? []).map((s) => ({
    source: String(s.source),
    sourceLabel: String(s.source_label),
    sourceUrl: String(s.source_url ?? ''),
    matchedTitle: String(s.matched_title ?? ''),
    priceToman: Number(s.price_toman),
    inStock: Boolean(s.in_stock),
    matchScore: Number(s.match_score),
    isDemo: Boolean(s.is_demo),
    fetchedAt: String(s.fetched_at),
  }));

  return {
    productId: String(raw.product_id),
    productName: String(raw.product_name),
    brand: String(raw.brand),
    model: String(raw.model ?? ''),
    purchasePrice: Number(raw.purchase_price),
    digikalaStatus: raw.digikala_status as MarketLookupResponse['digikalaStatus'],
    digikalaDisplay: String(raw.digikala_display),
    digikalaPrice: raw.digikala_price !== null ? Number(raw.digikala_price) : null,
    torobStatus: raw.torob_status as MarketLookupResponse['torobStatus'],
    torobDisplay: String(raw.torob_display),
    torobLowestPrice: raw.torob_lowest_price !== null ? Number(raw.torob_lowest_price) : null,
    torobHighestPrice: raw.torob_highest_price !== null ? Number(raw.torob_highest_price) : null,
    torobAveragePrice: raw.torob_average_price !== null ? Number(raw.torob_average_price) : null,
    recommendedPrice: raw.recommended_price !== null ? Number(raw.recommended_price) : null,
    formulaUsed: String(raw.formula_used),
    pricingNotes: String(raw.pricing_notes ?? ''),
    isDemo: Boolean(raw.is_demo),
    fromCache: Boolean(raw.from_cache),
    aiProvider: String(raw.ai_provider),
    pricingResultId: String(raw.pricing_result_id),
    sources,
    checkedAt: String(raw.checked_at),
  };
}

// --- Public API surface ---
export const api = {
  health: async () =>
    request<{ status: string; service: string; version: string; market_mode: string; ai_provider: string }>(
      '/api/v1/health',
      {},
      true
    ),

  auth: {
    login: async (username: string, password: string) => {
      const data = await request<{ access_token: string; user: Record<string, unknown> }>(
        '/api/v1/auth/login',
        { method: 'POST', body: JSON.stringify({ username, password }) },
        true
      );
      setStoredToken(data.access_token);
      return mapUser(data.user);
    },
    me: async () => mapUser(await request<Record<string, unknown>>('/api/v1/auth/me')),
    logout: () => setStoredToken(null),
  },

  users: {
    list: async () => (await request<Array<Record<string, unknown>>>('/api/v1/users')).map(mapUser),
    create: async (payload: {
      username: string;
      full_name: string;
      password: string;
      permissions: Permission[];
    }) => mapUser(await request<Record<string, unknown>>('/api/v1/users', { method: 'POST', body: JSON.stringify(payload) })),
    updatePermissions: async (
      userId: string,
      payload: { permissions: Permission[]; is_active?: boolean; full_name?: string }
    ) =>
      mapUser(
        await request<Record<string, unknown>>(`/api/v1/users/${userId}/permissions`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      ),
  },

  products: {
    list: async () => (await request<Array<Record<string, unknown>>>('/api/v1/products')).map(mapProduct),
    create: async (payload: {
      name: string;
      persian_name: string;
      brand: string;
      model: string;
      category: string;
      sku: string | null;
      specifications: string;
      purchase_price: number;
      selling_price: number;
      stock: number;
      low_stock_threshold: number;
    }) =>
      mapProduct(
        await request<Record<string, unknown>>('/api/v1/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      ),
    update: async (id: string, payload: Record<string, unknown>) =>
      mapProduct(
        await request<Record<string, unknown>>(`/api/v1/products/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      ),
    adjustStock: async (id: string, delta: number) =>
      mapProduct(
        await request<Record<string, unknown>>(`/api/v1/products/${id}/stock`, {
          method: 'POST',
          body: JSON.stringify({ delta }),
        })
      ),
    delete: async (id: string) => request<void>(`/api/v1/products/${id}`, { method: 'DELETE' }),
    importPreview: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return request<ExcelPreviewResponse>('/api/v1/products/import/preview', {
        method: 'POST',
        body: formData,
      });
    },
    importConfirm: async (rows: ExcelImportRow[]) =>
      request<ExcelConfirmResponse>('/api/v1/products/import/confirm', {
        method: 'POST',
        body: JSON.stringify({ rows }),
      }),
  },

  customers: {
    list: async () => (await request<Array<Record<string, unknown>>>('/api/v1/customers')).map(mapCustomer),
    detail: async (id: string) => mapCustomer(await request<Record<string, unknown>>(`/api/v1/customers/${id}`)),
    create: async (payload: { full_name: string; phone: string; note?: string }) =>
      mapCustomer(
        await request<Record<string, unknown>>('/api/v1/customers', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      ),
  },

  sales: {
    list: async () => (await request<Array<Record<string, unknown>>>('/api/v1/sales')).map(mapSale),
    create: async (payload: {
      customer_id: string;
      items: Array<{ product_id: string; quantity: number; unit_sale_price?: number }>;
      note?: string;
    }) =>
      mapSale(
        await request<Record<string, unknown>>('/api/v1/sales', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      ),
  },

  pricing: {
    getRules: async () => mapPricingSettings(await request<Record<string, unknown>>('/api/v1/pricing/rules')),
    saveRules: async (settings: PricingSettings) =>
      mapPricingSettings(
        await request<Record<string, unknown>>('/api/v1/pricing/rules', {
          method: 'PUT',
          body: JSON.stringify({
            mode: settings.mode,
            fixed_markup_percent: settings.fixedMarkupPercent,
            market_strategy: settings.marketStrategy,
            market_adjustment_percent: settings.marketAdjustmentPercent,
            combined_markup_weight: settings.combinedMarkupWeight,
            min_margin_percent: settings.minMarginPercent,
            rounding_step: settings.roundingStep,
          }),
        })
      ),
    lookup: async (productId: string, forceRefresh = false) =>
      mapMarketLookup(
        await request<Record<string, unknown>>(
          `/api/v1/pricing/lookup/${productId}?force_refresh=${forceRefresh ? 'true' : 'false'}`,
          { method: 'POST' }
        )
      ),
    applyPrice: async (productId: string, sellingPrice: number, pricingResultId?: string) =>
      mapProduct(
        await request<Record<string, unknown>>('/api/v1/pricing/apply', {
          method: 'POST',
          body: JSON.stringify({
            product_id: productId,
            selling_price: sellingPrice,
            operator_confirmed: true,
            pricing_result_id: pricingResultId ?? null,
          }),
        })
      ),
  },

  systemSettings: {
    getMarketAi: async () =>
      mapMarketAiSettings(await request<Record<string, unknown>>('/api/v1/settings/market-ai')),
    saveMarketAi: async (payload: {
      market_data_mode: MarketDataMode;
      market_cache_ttl_minutes: number;
      ai_agent_provider: AiProvider;
      ai_agent_base_url: string;
      ai_agent_model: string;
      ai_agent_api_key?: string | null;
    }) =>
      mapMarketAiSettings(
        await request<Record<string, unknown>>('/api/v1/settings/market-ai', {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      ),
    testAi: async (payload: {
      ai_agent_provider: AiProvider;
      ai_agent_base_url: string;
      ai_agent_model: string;
      ai_agent_api_key?: string | null;
    }) =>
      request<{ ok: boolean; provider: string; message: string }>('/api/v1/settings/market-ai/test', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
};
