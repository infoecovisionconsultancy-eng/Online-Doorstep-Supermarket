export type BarcodeSymbology =
  | 'EAN-13'
  | 'EAN-8'
  | 'UPC-A'
  | 'GTIN-14'
  | 'CODE-128 / 39'
  | 'SKU / Custom'
  | 'Unknown';

export interface BarcodeAnalysis {
  cleaned: string;
  symbology: BarcodeSymbology;
  isNumeric: boolean;
  hasValidCheckDigit: boolean | null;
  originHint: string | null;
}

export interface MarginSummary {
  effectivePrice: number;
  retailPrice: number;
  buyingPrice: number;
  discountPercent: number;
  unitProfitKES: number;
  grossMarginPercent: number;
  isLossMaking: boolean;
}

const GS1_PREFIX_HINTS: Array<{ start: number; end: number; label: string }> = [
  { start: 616, end: 616, label: 'Kenya (GS1 616)' },
  { start: 600, end: 601, label: 'South Africa' },
  { start: 613, end: 613, label: 'Algeria' },
  { start: 615, end: 615, label: 'Nigeria' },
  { start: 622, end: 622, label: 'Egypt' },
  { start: 628, end: 628, label: 'Saudi Arabia' },
  { start: 629, end: 629, label: 'UAE' },
  { start: 690, end: 699, label: 'China' },
  { start: 890, end: 890, label: 'India' },
  { start: 500, end: 509, label: 'UK' },
  { start: 400, end: 440, label: 'Germany' },
  { start: 300, end: 379, label: 'France' },
  { start: 450, end: 459, label: 'Japan' },
  { start: 490, end: 499, label: 'Japan' },
  { start: 0, end: 139, label: 'USA / Canada' },
];

/** Remove scanner symbology prefixes (e.g. ]E0, ]C1) and control characters. */
export function sanitizeScannedBarcode(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/^\][A-Za-z][0-9]/, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .replace(/\s+/g, '');
}

/** Verify standard GS1 Modulo-10 check digit for EAN-8, UPC-A, EAN-13, or GTIN-14. */
export function validateGs1CheckDigit(code: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits[digits.length - 1];
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const posFromRight = body.length - i;
    const weight = posFromRight % 2 === 1 ? 3 : 1;
    sum += body[i] * weight;
  }
  const expected = (10 - (sum % 10)) % 10;
  return expected === check;
}

/** Compute the GS1 check digit for a 7, 11, 12, or 13 digit numeric body. */
export function computeGs1CheckDigit(body: string): number | null {
  if (!/^\d{7}$|^\d{11}$|^\d{12}$|^\d{13}$/.test(body)) return null;
  const digits = body.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const posFromRight = digits.length - i;
    const weight = posFromRight % 2 === 1 ? 3 : 1;
    sum += digits[i] * weight;
  }
  return (10 - (sum % 10)) % 10;
}

/** Generate a valid GS1 Kenya-prefix (616) EAN-13 barcode for unbarcoded store commodities. */
export function generateKenyaEan13(seedNumber?: number): string {
  const num =
    typeof seedNumber === 'number' && Number.isFinite(seedNumber)
      ? Math.abs(Math.floor(seedNumber)) % 1_000_000_000
      : Math.floor(Math.random() * 900_000_000) + 100_000_000;
  const body = `616${String(num).padStart(9, '0')}`;
  const check = computeGs1CheckDigit(body) ?? 0;
  return `${body}${check}`;
}

export function getGs1OriginHint(code: string): string | null {
  if (!/^\d{12,14}$/.test(code)) return null;
  const ean13 = code.length === 12 ? `0${code}` : code.length === 14 ? code.slice(1) : code;
  const prefix = Number(ean13.slice(0, 3));
  const hit = GS1_PREFIX_HINTS.find((r) => prefix >= r.start && prefix <= r.end);
  return hit ? hit.label : null;
}

export function analyzeBarcode(raw: string): BarcodeAnalysis {
  const cleaned = sanitizeScannedBarcode(raw);
  if (!cleaned) {
    return { cleaned: '', symbology: 'Unknown', isNumeric: false, hasValidCheckDigit: null, originHint: null };
  }
  const isNumeric = /^\d+$/.test(cleaned);
  if (isNumeric && cleaned.length === 13) {
    return {
      cleaned,
      symbology: 'EAN-13',
      isNumeric: true,
      hasValidCheckDigit: validateGs1CheckDigit(cleaned),
      originHint: getGs1OriginHint(cleaned),
    };
  }
  if (isNumeric && cleaned.length === 8) {
    return {
      cleaned,
      symbology: 'EAN-8',
      isNumeric: true,
      hasValidCheckDigit: validateGs1CheckDigit(cleaned),
      originHint: null,
    };
  }
  if (isNumeric && cleaned.length === 12) {
    return {
      cleaned,
      symbology: 'UPC-A',
      isNumeric: true,
      hasValidCheckDigit: validateGs1CheckDigit(cleaned),
      originHint: getGs1OriginHint(cleaned),
    };
  }
  if (isNumeric && cleaned.length === 14) {
    return {
      cleaned,
      symbology: 'GTIN-14',
      isNumeric: true,
      hasValidCheckDigit: validateGs1CheckDigit(cleaned),
      originHint: getGs1OriginHint(cleaned),
    };
  }
  if (/^ODS-/i.test(cleaned)) {
    return {
      cleaned: cleaned.toUpperCase(),
      symbology: 'SKU / Custom',
      isNumeric: false,
      hasValidCheckDigit: null,
      originHint: 'Online Doorstep SKU',
    };
  }
  return {
    cleaned,
    symbology: 'CODE-128 / 39',
    isNumeric,
    hasValidCheckDigit: null,
    originHint: null,
  };
}

/** Real-time admin profit margin & anti-overcharge discount calculation. */
export function computeAdminMargin(
  buyingPrice: number,
  sellingPrice: number,
  discountedPrice?: number | null
): MarginSummary {
  const buy = Math.max(0, Number.isFinite(buyingPrice) ? buyingPrice : 0);
  const retail = Math.max(0, Number.isFinite(sellingPrice) ? sellingPrice : 0);
  const hasValidDiscount =
    typeof discountedPrice === 'number' && Number.isFinite(discountedPrice) && discountedPrice > 0 && discountedPrice < retail;
  const effectivePrice = hasValidDiscount ? discountedPrice : retail;
  const discountPercent = hasValidDiscount && retail > 0 ? Math.round(((retail - effectivePrice) / retail) * 100) : 0;
  const unitProfitKES = Math.round(effectivePrice - buy);
  const grossMarginPercent = effectivePrice > 0 ? Number((((effectivePrice - buy) / effectivePrice) * 100).toFixed(1)) : 0;
  return {
    effectivePrice: Math.round(effectivePrice),
    retailPrice: Math.round(retail),
    buyingPrice: Math.round(buy),
    discountPercent,
    unitProfitKES,
    grossMarginPercent,
    isLossMaking: unitProfitKES < 0,
  };
}

/**
 * Stateful burst detector for USB / Bluetooth HID keyboard-wedge barcode guns.
 * Hardware scanners typically type characters <= 50ms apart and terminate with Enter.
 */
export interface WedgeBufferState {
  buffer: string;
  lastKeyMs: number;
}

export function createWedgeBuffer(): WedgeBufferState {
  return { buffer: '', lastKeyMs: 0 };
}

export function processWedgeKey(
  state: WedgeBufferState,
  key: string,
  nowMs: number,
  maxGapMs = 60,
  minLength = 4
): { state: WedgeBufferState; scannedCode: string | null } {
  if (key === 'Enter') {
    const cleaned = sanitizeScannedBarcode(state.buffer);
    const gapOk = state.lastKeyMs > 0 && nowMs - state.lastKeyMs <= maxGapMs * 3;
    const reset: WedgeBufferState = { buffer: '', lastKeyMs: 0 };
    if (cleaned.length >= minLength && gapOk) {
      return { state: reset, scannedCode: cleaned };
    }
    return { state: reset, scannedCode: null };
  }
  if (key.length !== 1) {
    return { state, scannedCode: null };
  }
  const withinBurst = state.lastKeyMs > 0 && nowMs - state.lastKeyMs <= maxGapMs;
  return {
    state: {
      buffer: withinBurst ? `${state.buffer}${key}` : key,
      lastKeyMs: nowMs,
    },
    scannedCode: null,
  };
}
