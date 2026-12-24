export type PageId =
  | 'home'
  | 'products'
  | 'ai-pricing'
  | 'customers'
  | 'sales'
  | 'settings';

export type Permission = 'view' | 'create' | 'delete' | 'admin';

export type CustomerCategory = 'VIP' | 'وفادار' | 'عادی' | 'جدید';

export type PricingMode = 'manual' | 'fixed_markup' | 'market_based' | 'combined';

export type MarketReferenceStrategy = 'average' | 'min' | 'median';

export type RoundingStep = 0 | 10000 | 50000 | 100000;

export type MarketDataMode = 'mock' | 'live';

export type AiProvider = 'rules' | 'ollama' | 'openai_compatible';

export type SourceStatus = 'ok' | 'not_found' | 'unavailable' | 'source_error';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  isActive: boolean;
  permissions: Permission[];
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  persianName: string;
  brand: string;
  model: string;
  category: string;
  sku: string;
  specifications: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  unitProfit: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  note: string;
  category: CustomerCategory;
  joinedAt: string;
  firstPurchaseDate: string | null;
  lastPurchaseDate: string | null;
  purchaseCount: number;
  totalSpent: number;
  totalProfit: number;
  sales: SaleRecord[];
}

export interface SaleItem {
  id?: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPurchasePrice: number;
  unitSalePrice: number;
  lineTotal: number;
  lineProfit: number;
}

export interface SaleRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  date: string;
  items: SaleItem[];
  totalAmount: number;
  totalProfit: number;
  note?: string;
}

export interface PricingSettings {
  mode: PricingMode;
  fixedMarkupPercent: number;
  marketStrategy: MarketReferenceStrategy;
  marketAdjustmentPercent: number;
  combinedMarkupWeight: number;
  minMarginPercent: number;
  roundingStep: RoundingStep;
}

export interface MarketListing {
  source: string;
  sourceLabel: string;
  sourceUrl: string;
  matchedTitle: string;
  priceToman: number;
  inStock: boolean;
  matchScore: number;
  isDemo: boolean;
  fetchedAt: string;
}

export interface MarketLookupResponse {
  productId: string;
  productName: string;
  brand: string;
  model: string;
  purchasePrice: number;
  digikalaStatus: SourceStatus;
  digikalaDisplay: string;
  digikalaPrice: number | null;
  torobStatus: SourceStatus;
  torobDisplay: string;
  torobLowestPrice: number | null;
  torobHighestPrice: number | null;
  torobAveragePrice: number | null;
  recommendedPrice: number | null;
  formulaUsed: string;
  pricingNotes: string;
  isDemo: boolean;
  fromCache: boolean;
  aiProvider: string;
  pricingResultId: string;
  sources: MarketListing[];
  checkedAt: string;
}

export interface MarketAiSettings {
  marketDataMode: MarketDataMode;
  marketCacheTtlMinutes: number;
  aiAgentProvider: AiProvider;
  aiAgentBaseUrl: string;
  aiAgentModel: string;
  hasApiKey: boolean;
  apiKeyPreview: string;
  updatedAt: string;
}

export interface ExcelImportRow {
  row_number: number;
  product_name: string;
  persian_name: string;
  brand: string;
  model: string;
  category: string;
  sku: string | null;
  specifications: string;
  purchase_price: number | null;
  selling_price: number | null;
  stock_quantity: number | null;
  status: 'valid' | 'duplicate' | 'invalid';
  errors: string[];
}

export interface ExcelPreviewResponse {
  filename: string;
  detected_columns: string[];
  total_rows: number;
  valid_count: number;
  duplicate_count: number;
  invalid_count: number;
  rows: ExcelImportRow[];
}

export interface ExcelConfirmResponse {
  inserted_count: number;
  skipped_duplicate_count: number;
  failed_count: number;
  errors: string[];
}

export interface PricingCalculationResult {
  mode: PricingMode;
  suggestedPrice: number;
  rawPrice: number;
  estimatedProfit: number;
  marginPercent: number;
  markupOnCostPercent: number;
  marketAverage: number | null;
  marketMin: number | null;
  marketMax: number | null;
  marketMedian: number | null;
  marketAnchor: number | null;
  formulaLabel: string;
  formulaDetail: string;
  guardrailApplied: boolean;
  guardrailMinPrice: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
