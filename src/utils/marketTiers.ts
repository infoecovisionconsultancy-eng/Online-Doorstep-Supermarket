import type { MarketTier, PublicProduct } from '../shared/types';

export interface MarketTierMeta {
  id: MarketTier;
  label: string;
  shortLabel: string;
  audience: string;
  description: string;
  colorHex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const MARKET_TIERS: readonly MarketTierMeta[] = [
  {
    id: 'value',
    label: 'Value / Everyday',
    shortLabel: 'Value',
    audience: 'Budget-smart households & students',
    description: 'Essential high-demand staples, starter cables, and everyday commodities priced for maximum affordability.',
    colorHex: '#047857',
    bgClass: 'bg-[#ECFDF5]',
    textClass: 'text-[#047857]',
    borderClass: 'border-[#A7F3D0]',
  },
  {
    id: 'standard',
    label: 'Middle Class',
    shortLabel: 'Middle',
    audience: 'Families, campuses & growing SMEs',
    description: 'Reliable mid-range brands balancing durability, warranty, and fair Kenyan market pricing.',
    colorHex: '#1D4ED8',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1D4ED8]',
    borderClass: 'border-[#BFDBFE]',
  },
  {
    id: 'premium',
    label: 'Premium / High-Class',
    shortLabel: 'Premium',
    audience: 'Executive homes, studios & institutions',
    description: 'Flagship appliances, pro band rigs, industrial power cables, laptops, and luxury furniture.',
    colorHex: '#B45309',
    bgClass: 'bg-[#FFFBEB]',
    textClass: 'text-[#B45309]',
    borderClass: 'border-[#FDE68A]',
  },
];

export const MARKET_TIER_MAP: Record<MarketTier, MarketTierMeta> = {
  value: MARKET_TIERS[0],
  standard: MARKET_TIERS[1],
  premium: MARKET_TIERS[2],
};

const GROCERY_CATEGORY_IDS = new Set([
  'cat-produce',
  'cat-meat-fish',
  'cat-dairy-eggs',
  'cat-bakery',
  'cat-cereals-dry',
  'cat-bev',
  'cat-snacks',
  'cat-clean',
  'cat-beauty',
  'cat-baby',
  'cat-frozen',
]);

/**
 * Deterministic market-tier classifier balancing grocery vs durable price bands
 * so every category spans Value (low-cost), Middle Class, and Premium demand.
 */
export function classifyMarketTier(input: {
  categoryId: string;
  sellingPrice: number;
  discountedPrice?: number | null;
  name?: string;
}): MarketTier {
  const effective = input.discountedPrice && input.discountedPrice > 0 ? input.discountedPrice : input.sellingPrice;
  const nameLower = (input.name || '').toLowerCase();

  // Explicit keywords win cleanly for edge cases
  if (/(flagship|oled|executive|industrial|pro |5-piece|12-channel|4-door|espresso|molo lamb|tiger prawns|macadamia|olive oil|sourdough|macbook|iphone 13|3-phase)/.test(nameLower)) {
    return 'premium';
  }
  if (/(economy|budget|starter|500g|entry |basic |sukuma|dhania|3-way|single|everyday)/.test(nameLower) && effective < 9000) {
    return 'value';
  }

  if (GROCERY_CATEGORY_IDS.has(input.categoryId)) {
    if (effective <= 220) return 'value';
    if (effective <= 550) return 'standard';
    return 'premium';
  }

  if (input.categoryId === 'cat-cables' || input.categoryId === 'cat-accessories' || input.categoryId === 'cat-sports' || input.categoryId === 'cat-home') {
    if (effective <= 1800) return 'value';
    if (effective <= 6500) return 'standard';
    return 'premium';
  }

  // Durable high-ticket categories (Furniture, Electronics, Phones, Laptops, Music)
  if (effective <= 9500) return 'value';
  if (effective <= 35000) return 'standard';
  return 'premium';
}

export function getEffectiveMarketTier(
  product: Pick<PublicProduct, 'marketTier' | 'categoryId' | 'sellingPrice' | 'discountedPrice' | 'name'>
): MarketTier {
  return product.marketTier ?? classifyMarketTier(product);
}

export interface MarketTierSummaryRow {
  tier: MarketTier;
  label: string;
  shortLabel: string;
  colorHex: string;
  productCount: number;
  inStockUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  inventoryValueKES: number;
  avgPriceKES: number;
  sharePct: number;
}

export function summarizeMarketTiers(
  products: Array<
    Pick<
      PublicProduct,
      'marketTier' | 'categoryId' | 'sellingPrice' | 'discountedPrice' | 'availableQuantity' | 'minStockLevel' | 'name'
    >
  >
): MarketTierSummaryRow[] {
  const buckets: Record<
    MarketTier,
    { count: number; units: number; low: number; oos: number; value: number; priceSum: number }
  > = {
    value: { count: 0, units: 0, low: 0, oos: 0, value: 0, priceSum: 0 },
    standard: { count: 0, units: 0, low: 0, oos: 0, value: 0, priceSum: 0 },
    premium: { count: 0, units: 0, low: 0, oos: 0, value: 0, priceSum: 0 },
  };

  for (const p of products) {
    const tier = getEffectiveMarketTier(p);
    const price = Math.round(p.discountedPrice ?? p.sellingPrice);
    const b = buckets[tier];
    b.count += 1;
    b.units += Math.max(0, p.availableQuantity);
    if (p.availableQuantity <= 0) b.oos += 1;
    else if (p.availableQuantity <= p.minStockLevel) b.low += 1;
    b.value += price * Math.max(0, p.availableQuantity);
    b.priceSum += price;
  }

  const totalCount = Math.max(1, products.length);
  return MARKET_TIERS.map((meta) => {
    const b = buckets[meta.id];
    return {
      tier: meta.id,
      label: meta.label,
      shortLabel: meta.shortLabel,
      colorHex: meta.colorHex,
      productCount: b.count,
      inStockUnits: b.units,
      lowStockCount: b.low,
      outOfStockCount: b.oos,
      inventoryValueKES: b.value,
      avgPriceKES: b.count > 0 ? Math.round(b.priceSum / b.count) : 0,
      sharePct: products.length > 0 ? Math.round((b.count / totalCount) * 100) : 0,
    };
  });
}
