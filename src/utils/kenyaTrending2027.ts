import type { Category, PublicProduct } from '../shared/types';
import { classifyDemandLevel, type DemandLevel } from './catalogue2027Insights';

export type TrendWaveId =
  | 'all'
  | 'back-to-school'
  | 'groceries-produce'
  | 'beauty-baby'
  | 'energy-tech'
  | 'home-fashion'
  | 'auto-wellness';

export type TrendMonthIndex = 0 | 1 | 2; // 0 = Jan 2027, 1 = Feb 2027, 2 = Mar 2027

export interface TrendWaveMeta {
  id: Exclude<TrendWaveId, 'all'>;
  label: string;
  shortLabel: string;
  description: string;
  categoryIds: string[];
  color: string;
  softBg: string;
  textColor: string;
  borderColor: string;
  peakMonths: TrendMonthIndex[];
}

export const TREND_WAVES_2027: TrendWaveMeta[] = [
  {
    id: 'back-to-school',
    label: 'Back-to-School & Term 1',
    shortLabel: 'Back-to-School',
    description: 'Uniforms, shoes, exercise books, bags, stationery & lab apparatus',
    categoryIds: ['cat-uniforms', 'cat-books', 'cat-lab'],
    color: '#D97706',
    softBg: '#FFFBEB',
    textColor: '#92400E',
    borderColor: '#FDE68A',
    peakMonths: [0, 1],
  },
  {
    id: 'groceries-produce',
    label: 'Groceries & Fresh Produce',
    shortLabel: 'Groceries',
    description: 'Unga, oil, rice, milk, beans, fresh vegetables & fruits',
    categoryIds: [
      'cat-cereals-dry',
      'cat-produce',
      'cat-dairy-eggs',
      'cat-bakery',
      'cat-meat-fish',
      'cat-bev',
      'cat-frozen',
    ],
    color: '#059669',
    softBg: '#ECFDF5',
    textColor: '#065F46',
    borderColor: '#A7F3D0',
    peakMonths: [0, 1, 2],
  },
  {
    id: 'beauty-baby',
    label: 'Beauty, Cleaning & Baby',
    shortLabel: 'Care & Baby',
    description: 'Lotions, soaps, detergents, tissues, diapers & baby care',
    categoryIds: ['cat-beauty', 'cat-clean', 'cat-baby'],
    color: '#DB2777',
    softBg: '#FDF2F8',
    textColor: '#9D174D',
    borderColor: '#FBCFE8',
    peakMonths: [0, 1],
  },
  {
    id: 'energy-tech',
    label: 'Solar, TVs & Tech Gear',
    shortLabel: 'Solar & Tech',
    description: 'Solar kits, backup bulbs, phones, smart TVs, woofers & cyber café gear',
    categoryIds: [
      'cat-energy',
      'cat-electronics',
      'cat-accessories',
      'cat-phones',
      'cat-cables',
      'cat-cyber',
      'cat-computers',
    ],
    color: '#2563EB',
    softBg: '#EFF6FF',
    textColor: '#1E3A8A',
    borderColor: '#BFDBFE',
    peakMonths: [1, 2],
  },
  {
    id: 'home-fashion',
    label: 'Home, Kitchen & Fashion',
    shortLabel: 'Home & Style',
    description: 'Sufurias, kettles, bedding, mattresses, clothing & footwear',
    categoryIds: ['cat-home', 'cat-furniture', 'cat-fashion'],
    color: '#7C3AED',
    softBg: '#F5F3FF',
    textColor: '#5B21B6',
    borderColor: '#DDD6FE',
    peakMonths: [0, 2],
  },
  {
    id: 'auto-wellness',
    label: 'Auto, Business & Wellness',
    shortLabel: 'Auto & Health',
    description: 'Car gear, printing paper, first-aid kits, fitness mats & wellness',
    categoryIds: ['cat-auto-office', 'cat-wellness'],
    color: '#0D9488',
    softBg: '#F0FDFA',
    textColor: '#115E59',
    borderColor: '#99F6E4',
    peakMonths: [0, 2],
  },
];

export const DEMAND_COLORS: Record<DemandLevel, string> = {
  'Very High': '#059669',
  High: '#2563EB',
  Seasonal: '#D97706',
  Medium: '#7C3AED',
};

export function resolveProductWave(categoryId: string): TrendWaveMeta {
  const matched = TREND_WAVES_2027.find((w) => w.categoryIds.includes(categoryId));
  return matched ?? TREND_WAVES_2027[1];
}

export function getEffectivePrice(product: Pick<PublicProduct, 'sellingPrice' | 'discountedPrice'>): number {
  if (
    typeof product.discountedPrice === 'number' &&
    product.discountedPrice > 0 &&
    product.discountedPrice < product.sellingPrice
  ) {
    return product.discountedPrice;
  }
  return product.sellingPrice;
}

export function getDiscountPercent(product: Pick<PublicProduct, 'sellingPrice' | 'discountedPrice'>): number {
  if (
    typeof product.discountedPrice !== 'number' ||
    product.discountedPrice <= 0 ||
    product.discountedPrice >= product.sellingPrice ||
    product.sellingPrice <= 0
  ) {
    return 0;
  }
  return Math.round(((product.sellingPrice - product.discountedPrice) / product.sellingPrice) * 100);
}

export function getSavingsAmount(product: Pick<PublicProduct, 'sellingPrice' | 'discountedPrice'>): number {
  const disc = getEffectivePrice(product);
  return Math.max(0, Math.round(product.sellingPrice - disc));
}

export interface TrendingHeadlineMetrics {
  totalSkus: number;
  totalAisles: number;
  trendingCount: number;
  bestSellerCount: number;
  seasonalPriorityCount: number;
  onDealCount: number;
  avgDiscountPct: number;
  inStockCount: number;
  inStockPct: number;
  lowStockCount: number;
}

export function computeTrendingMetrics(
  products: PublicProduct[],
  categories: Category[]
): TrendingHeadlineMetrics {
  let trendingCount = 0;
  let bestSellerCount = 0;
  let seasonalPriorityCount = 0;
  let onDealCount = 0;
  let discountPctSum = 0;
  let inStockCount = 0;
  let lowStockCount = 0;

  for (const p of products) {
    if (p.trending) trendingCount++;
    if (p.bestSeller) bestSellerCount++;
    const demand = classifyDemandLevel({
      categoryId: p.categoryId,
      bestSeller: p.bestSeller,
      trending: p.trending,
      name: p.name,
    });
    if (demand === 'Seasonal') seasonalPriorityCount++;
    const discPct = getDiscountPercent(p);
    if (discPct > 0) {
      onDealCount++;
      discountPctSum += discPct;
    }
    if (p.availableQuantity > 0) inStockCount++;
    if (p.availableQuantity <= p.minStockLevel) lowStockCount++;
  }

  return {
    totalSkus: products.length,
    totalAisles: categories.length,
    trendingCount,
    bestSellerCount,
    seasonalPriorityCount,
    onDealCount,
    avgDiscountPct: onDealCount > 0 ? Math.round((discountPctSum / onDealCount) * 10) / 10 : 0,
    inStockCount,
    inStockPct: products.length > 0 ? Math.round((inStockCount / products.length) * 100) : 0,
    lowStockCount,
  };
}

export interface WaveChartDatum {
  id: Exclude<TrendWaveId, 'all'>;
  name: string;
  fullLabel: string;
  totalSkus: number;
  trendingSkus: number;
  dealSkus: number;
  avgPrice: number;
  totalUnits: number;
  color: string;
}

export function buildWaveChartData(products: PublicProduct[]): WaveChartDatum[] {
  return TREND_WAVES_2027.map((wave) => {
    const waveProducts = products.filter((p) => wave.categoryIds.includes(p.categoryId));
    const trendingSkus = waveProducts.filter((p) => p.trending || p.bestSeller).length;
    const dealSkus = waveProducts.filter((p) => getDiscountPercent(p) > 0).length;
    const priceSum = waveProducts.reduce((acc, p) => acc + getEffectivePrice(p), 0);
    const totalUnits = waveProducts.reduce((acc, p) => acc + Math.max(0, p.availableQuantity), 0);

    return {
      id: wave.id,
      name: wave.shortLabel,
      fullLabel: wave.label,
      totalSkus: waveProducts.length,
      trendingSkus,
      dealSkus,
      avgPrice: waveProducts.length > 0 ? Math.round(priceSum / waveProducts.length) : 0,
      totalUnits,
      color: wave.color,
    };
  });
}

export interface DemandMixDatum {
  level: DemandLevel;
  count: number;
  pct: number;
  color: string;
}

export function buildDemandMixData(products: PublicProduct[]): DemandMixDatum[] {
  const counts: Record<DemandLevel, number> = {
    'Very High': 0,
    High: 0,
    Seasonal: 0,
    Medium: 0,
  };

  for (const p of products) {
    const level = classifyDemandLevel({
      categoryId: p.categoryId,
      bestSeller: p.bestSeller,
      trending: p.trending,
      name: p.name,
    });
    counts[level]++;
  }

  const total = products.length;
  return (['Very High', 'High', 'Seasonal', 'Medium'] as DemandLevel[]).map((level) => ({
    level,
    count: counts[level],
    pct: total > 0 ? Math.round((counts[level] / total) * 100) : 0,
    color: DEMAND_COLORS[level],
  }));
}

export interface CategoryChartDatum {
  categoryId: string;
  name: string;
  totalSkus: number;
  trendingSkus: number;
  dealSkus: number;
  color: string;
}

export function buildTopCategoryChartData(
  products: PublicProduct[],
  categories: Category[],
  limit = 10
): CategoryChartDatum[] {
  const map = new Map<string, { name: string; totalSkus: number; trendingSkus: number; dealSkus: number }>();

  for (const c of categories) {
    map.set(c.id, { name: c.name, totalSkus: 0, trendingSkus: 0, dealSkus: 0 });
  }

  for (const p of products) {
    const entry = map.get(p.categoryId) ?? {
      name: p.categoryName || p.categoryId,
      totalSkus: 0,
      trendingSkus: 0,
      dealSkus: 0,
    };
    entry.totalSkus++;
    if (p.trending || p.bestSeller) entry.trendingSkus++;
    if (getDiscountPercent(p) > 0) entry.dealSkus++;
    map.set(p.categoryId, entry);
  }

  return Array.from(map.entries())
    .map(([categoryId, d]) => ({
      categoryId,
      name: d.name.length > 19 ? `${d.name.slice(0, 18).trimEnd()}…` : d.name,
      totalSkus: d.totalSkus,
      trendingSkus: d.trendingSkus,
      dealSkus: d.dealSkus,
      color: resolveProductWave(categoryId).color,
    }))
    .filter((d) => d.totalSkus > 0)
    .sort((a, b) => b.trendingSkus - a.trendingSkus || b.totalSkus - a.totalSkus)
    .slice(0, Math.max(1, limit));
}

export type TrendSortOption = 'rank' | 'savings' | 'price_asc' | 'price_desc';

export function scoreTrendingProduct(product: PublicProduct, monthIndex: TrendMonthIndex = 0): number {
  let score = 0;
  if (product.trending) score += 40;
  if (product.bestSeller) score += 30;
  if (product.featured) score += 15;
  if (product.newArrival) score += 12;

  const discPct = getDiscountPercent(product);
  if (discPct > 0) score += Math.min(25, discPct);

  const demand = classifyDemandLevel({
    categoryId: product.categoryId,
    bestSeller: product.bestSeller,
    trending: product.trending,
    name: product.name,
  });

  if (demand === 'Seasonal' && monthIndex === 0) score += 28;
  else if (demand === 'Very High') score += 20;
  else if (demand === 'High') score += 14;
  else if (demand === 'Seasonal') score += 10;

  const wave = resolveProductWave(product.categoryId);
  if (wave.peakMonths.includes(monthIndex)) score += 10;
  if (product.availableQuantity > product.minStockLevel) score += 5;

  return score;
}

export interface FilterTrendingOptions {
  waveId?: TrendWaveId;
  monthIndex?: TrendMonthIndex;
  query?: string;
  onlyDeals?: boolean;
  onlyFlagged?: boolean;
  sortBy?: TrendSortOption;
}

export function filterTrendingProducts2027(
  products: PublicProduct[],
  options: FilterTrendingOptions = {}
): PublicProduct[] {
  const {
    waveId = 'all',
    monthIndex = 0,
    query = '',
    onlyDeals = false,
    onlyFlagged = false,
    sortBy = 'rank',
  } = options;

  const waveDef = waveId === 'all' ? null : TREND_WAVES_2027.find((w) => w.id === waveId) ?? null;
  const q = query.trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (waveDef && !waveDef.categoryIds.includes(p.categoryId)) return false;
    if (onlyDeals && getDiscountPercent(p) <= 0) return false;
    if (onlyFlagged && !p.trending && !p.bestSeller && !p.featured) return false;
    if (q) {
      const hay = `${p.name} ${p.brand} ${p.categoryName} ${p.unit}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'savings') {
      return getDiscountPercent(b) - getDiscountPercent(a) || getSavingsAmount(b) - getSavingsAmount(a);
    }
    if (sortBy === 'price_asc') {
      return getEffectivePrice(a) - getEffectivePrice(b);
    }
    if (sortBy === 'price_desc') {
      return getEffectivePrice(b) - getEffectivePrice(a);
    }
    return (
      scoreTrendingProduct(b, monthIndex) - scoreTrendingProduct(a, monthIndex) ||
      getDiscountPercent(b) - getDiscountPercent(a) ||
      a.name.localeCompare(b.name)
    );
  });
}

export function buildTopDeals(products: PublicProduct[], limit = 6): PublicProduct[] {
  return products
    .filter((p) => getDiscountPercent(p) > 0 && p.availableQuantity > 0)
    .sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a) || getSavingsAmount(b) - getSavingsAmount(a))
    .slice(0, Math.max(1, limit));
}
