import type {
  MarketReferenceStrategy,
  PricingCalculationResult,
  PricingMode,
  PricingSettings,
  Product,
  RoundingStep,
} from '../types';
import { formatPercent, formatToman } from './formatters';

export const PRICING_MODE_META: Record<
  PricingMode,
  { label: string; shortLabel: string; description: string }
> = {
  manual: {
    label: 'قیمت‌گذاری دستی',
    shortLabel: 'دستی',
    description: 'قیمت فروش فعلی محصول مبنا قرار می‌گیرد و فقط فروشنده آن را تغییر می‌دهد.',
  },
  fixed_markup: {
    label: 'درصد سود ثابت روی خرید',
    shortLabel: 'سود ثابت',
    description: 'درصد مشخصی به قیمت خرید اضافه می‌شود تا سود یکنواخت تضمین شود.',
  },
  market_based: {
    label: 'مبتنی بر قیمت بازار (دمو)',
    shortLabel: 'مبتنی بر بازار',
    description: 'قیمت پیشنهادی بر اساس میانگین، کمترین یا میانه قیمت‌های نمایشی بازار محاسبه می‌شود.',
  },
  combined: {
    label: 'ترکیبی (سود + بازار)',
    shortLabel: 'ترکیبی',
    description: 'میانگین وزن‌دار بین هدف سود فروشگاه و مرجع قیمت‌های نمایشی بازار با حفظ حداقل حاشیه سود.',
  },
};

export const MARKET_STRATEGY_LABELS: Record<MarketReferenceStrategy, string> = {
  average: 'میانگین قیمت بازار',
  min: 'کمترین قیمت بازار',
  median: 'میانه قیمت بازار',
};

export function roundPrice(price: number, step: RoundingStep): number {
  if (!step || step <= 0) return Math.round(price);
  return Math.round(price / step) * step;
}

export function getMarketStats(marketPrices: number[]): {
  average: number | null;
  min: number | null;
  max: number | null;
  median: number | null;
} {
  const prices = marketPrices
    .filter((p) => Number.isFinite(p) && p > 0)
    .sort((a, b) => a - b);

  if (prices.length === 0) {
    return { average: null, min: null, max: null, median: null };
  }

  const min = prices[0];
  const max = prices[prices.length - 1];
  const average = prices.reduce((sum, p) => sum + p, 0) / prices.length;
  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length % 2 === 0 ? (prices[mid - 1] + prices[mid]) / 2 : prices[mid];

  return { average, min, max, median };
}

export function calculateSuggestedPrice(
  product: Pick<Product, 'purchasePrice' | 'sellingPrice'>,
  settings: PricingSettings,
  marketPrices: number[] = []
): PricingCalculationResult {
  const cost = Math.max(0, product.purchasePrice);
  const stats = getMarketStats(marketPrices);

  let marketAnchor: number | null = null;
  if (stats.average !== null && stats.min !== null && stats.median !== null) {
    switch (settings.marketStrategy) {
      case 'min':
        marketAnchor = stats.min;
        break;
      case 'median':
        marketAnchor = stats.median;
        break;
      case 'average':
      default:
        marketAnchor = stats.average;
        break;
    }
  }

  const markupTarget = cost * (1 + settings.fixedMarkupPercent / 100);
  const marketTarget =
    marketAnchor !== null
      ? marketAnchor * (1 + settings.marketAdjustmentPercent / 100)
      : markupTarget;

  let rawPrice = product.sellingPrice;
  let formulaLabel = PRICING_MODE_META[settings.mode].label;
  let formulaDetail = '';

  switch (settings.mode) {
    case 'manual': {
      rawPrice = product.sellingPrice;
      formulaDetail = `قیمت فعلی ثبت‌شده (${formatToman(product.sellingPrice)}) بدون تغییر خودکار نمایش داده می‌شود.`;
      break;
    }
    case 'fixed_markup': {
      rawPrice = markupTarget;
      formulaDetail = `${formatToman(cost)} × (۱ + ${formatPercent(settings.fixedMarkupPercent)}) = ${formatToman(rawPrice)}`;
      break;
    }
    case 'market_based': {
      if (marketAnchor !== null) {
        rawPrice = marketTarget;
        const strategyText = MARKET_STRATEGY_LABELS[settings.marketStrategy];
        const adjSign = settings.marketAdjustmentPercent >= 0 ? '+' : '';
        formulaDetail = `${strategyText} (${formatToman(marketAnchor)}) با تعدیل ${adjSign}${formatPercent(settings.marketAdjustmentPercent)} = ${formatToman(rawPrice)}`;
      } else {
        rawPrice = markupTarget;
        formulaDetail = `داده نمایشی بازار موجود نیست؛ از سود ثابت ${formatPercent(settings.fixedMarkupPercent)} استفاده شد.`;
      }
      break;
    }
    case 'combined': {
      const markupWeight = Math.min(100, Math.max(0, settings.combinedMarkupWeight)) / 100;
      const marketWeight = 1 - markupWeight;
      if (marketAnchor !== null) {
        rawPrice = markupTarget * markupWeight + marketTarget * marketWeight;
        formulaDetail = `${formatPercent(markupWeight * 100)} هدف سود (${formatToman(markupTarget)}) + ${formatPercent(marketWeight * 100)} بازار (${formatToman(marketTarget)})`;
      } else {
        rawPrice = markupTarget;
        formulaDetail = `داده نمایشی بازار موجود نیست؛ محاسبه با سود ثابت ${formatPercent(settings.fixedMarkupPercent)} انجام شد.`;
      }
      break;
    }
  }

  // Apply minimum margin guardrail for automated modes
  const minMarginRatio = Math.min(80, Math.max(0, settings.minMarginPercent)) / 100;
  const guardrailMinPrice = cost > 0 ? cost * (1 + minMarginRatio) : 0;
  let guardrailApplied = false;

  if (settings.mode !== 'manual' && rawPrice < guardrailMinPrice) {
    rawPrice = guardrailMinPrice;
    guardrailApplied = true;
  }

  const suggestedPrice =
    settings.mode === 'manual'
      ? Math.round(rawPrice)
      : roundPrice(rawPrice, settings.roundingStep);

  const estimatedProfit = suggestedPrice - cost;
  const marginPercent = suggestedPrice > 0 ? (estimatedProfit / suggestedPrice) * 100 : 0;
  const markupOnCostPercent = cost > 0 ? (estimatedProfit / cost) * 100 : 0;

  return {
    mode: settings.mode,
    suggestedPrice,
    rawPrice: Math.round(rawPrice),
    estimatedProfit,
    marginPercent,
    markupOnCostPercent,
    marketAverage: stats.average,
    marketMin: stats.min,
    marketMax: stats.max,
    marketMedian: stats.median,
    marketAnchor,
    formulaLabel,
    formulaDetail,
    guardrailApplied,
    guardrailMinPrice: Math.round(guardrailMinPrice),
  };
}
