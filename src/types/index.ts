export type PageId =
  | 'home'
  | 'products'
  | 'ai-pricing'
  | 'customers'
  | 'sales'
  | 'settings';

export type CustomerCategory = 'VIP' | 'وفادار' | 'عادی' | 'جدید';

export type PricingMode = 'manual' | 'fixed_markup' | 'market_based' | 'combined';

export type MarketReferenceStrategy = 'average' | 'min' | 'median';

export type RoundingStep = 0 | 10000 | 50000 | 100000;

export interface MarketPriceSample {
  id: string;
  sourceLabel: string;
  price: number;
  note?: string;
}

export interface Product {
  id: string;
  name: string;
  persianName: string;
  brand: string;
  category: string;
  sku: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  marketSamples: MarketPriceSample[];
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  category: CustomerCategory;
  note?: string;
  joinedAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPurchasePrice: number;
  unitSalePrice: number;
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
  manualDefaultPriceDeltaPercent: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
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

export interface CustomerSummary extends Customer {
  purchaseCount: number;
  totalSpent: number;
  totalProfit: number;
  lastPurchaseDate: string | null;
  sales: SaleRecord[];
}
