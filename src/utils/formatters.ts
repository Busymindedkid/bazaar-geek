const faNumberFormatter = new Intl.NumberFormat('fa-IR');

export function formatNumber(value: number): string {
  return faNumberFormatter.format(Math.round(value));
}

export function formatToman(value: number): string {
  return `${formatNumber(value)} تومان`;
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${faNumberFormatter.format(rounded)}٪`;
}

export function toPersianDigits(input: string): string {
  const map: Record<string, string> = {
    '0': '۰',
    '1': '۱',
    '2': '۲',
    '3': '۳',
    '4': '۴',
    '5': '۵',
    '6': '۶',
    '7': '۷',
    '8': '۸',
    '9': '۹',
  };
  return input.replace(/[0-9]/g, (d) => map[d] ?? d);
}

export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[,\s٬،]/g, '');
}

export function parseNumericInput(input: string): number {
  const cleaned = normalizeDigits(input).replace(/[^\d.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatPersianDate(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return isoDate;
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function formatShortPersianDate(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return isoDate;
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function getStockStatus(
  stock: number,
  lowThreshold: number
): { label: string; tone: 'success' | 'warning' | 'danger' } {
  if (stock <= 0) {
    return { label: 'ناموجود', tone: 'danger' };
  }
  if (stock <= lowThreshold) {
    return { label: 'موجودی کم', tone: 'warning' };
  }
  return { label: 'موجود', tone: 'success' };
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
