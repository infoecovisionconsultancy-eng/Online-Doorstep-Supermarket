import assert from 'node:assert/strict';
import test from 'node:test';
import type { Category, PublicProduct } from '../shared/types';
import {
  buildDemandMixData,
  buildTopCategoryChartData,
  buildTopDeals,
  buildWaveChartData,
  computeTrendingMetrics,
  filterTrendingProducts2027,
  getDiscountPercent,
  getEffectivePrice,
  getSavingsAmount,
  resolveProductWave,
  scoreTrendingProduct,
} from './kenyaTrending2027';

function makeProduct(overrides: Partial<PublicProduct>): PublicProduct {
  return {
    id: overrides.id ?? 'p-1',
    sku: overrides.sku ?? 'SKU-1',
    barcode: overrides.barcode ?? '6160000000001',
    name: overrides.name ?? 'Sample Product',
    categoryId: overrides.categoryId ?? 'cat-cereals-dry',
    categoryName: overrides.categoryName ?? 'Groceries & Cereals',
    brand: overrides.brand ?? 'TestBrand',
    unit: overrides.unit ?? '2kg',
    description: overrides.description ?? 'Clean Kenyan product',
    imageUrl: overrides.imageUrl ?? '/assets/sample.jpg',
    sellingPrice: overrides.sellingPrice ?? 250,
    discountedPrice: overrides.discountedPrice ?? null,
    availableQuantity: overrides.availableQuantity ?? 40,
    minStockLevel: overrides.minStockLevel ?? 10,
    branchStock: overrides.branchStock ?? {},
    status: overrides.status ?? 'active',
    featured: overrides.featured ?? false,
    bestSeller: overrides.bestSeller ?? false,
    newArrival: overrides.newArrival ?? false,
    trending: overrides.trending ?? false,
    ...overrides,
  } as PublicProduct;
}

const sampleCategories: Category[] = [
  { id: 'cat-uniforms', name: 'School Uniforms', slug: 'school-uniforms', iconKey: 'shirt', description: '', imageUrl: '', sortOrder: 1 },
  { id: 'cat-cereals-dry', name: 'Groceries & Cereals', slug: 'groceries-cereals', iconKey: 'wheat', description: '', imageUrl: '', sortOrder: 2 },
  { id: 'cat-energy', name: 'Solar & Energy', slug: 'solar-energy', iconKey: 'sun', description: '', imageUrl: '', sortOrder: 3 },
  { id: 'cat-wellness', name: 'Health & Wellness', slug: 'health-wellness', iconKey: 'heart', description: '', imageUrl: '', sortOrder: 4 },
];

const sampleProducts: PublicProduct[] = [
  makeProduct({
    id: 'u1',
    name: 'Grey School Trousers',
    categoryId: 'cat-uniforms',
    categoryName: 'School Uniforms',
    sellingPrice: 1200,
    discountedPrice: 960,
    trending: true,
    bestSeller: true,
  }),
  makeProduct({
    id: 'g1',
    name: 'Maize Flour 2kg',
    categoryId: 'cat-cereals-dry',
    categoryName: 'Groceries & Cereals',
    sellingPrice: 200,
    discountedPrice: null,
    bestSeller: true,
    availableQuantity: 5,
    minStockLevel: 10,
  }),
  makeProduct({
    id: 'e1',
    name: 'Solar Lighting Kit',
    categoryId: 'cat-energy',
    categoryName: 'Solar & Energy',
    sellingPrice: 5000,
    discountedPrice: 4000,
    trending: true,
    availableQuantity: 0,
  }),
  makeProduct({
    id: 'w1',
    name: 'Yoga Exercise Mat 8mm',
    categoryId: 'cat-wellness',
    categoryName: 'Health & Wellness',
    sellingPrice: 1500,
    discountedPrice: 1350,
    newArrival: true,
  }),
];

test('discount and effective price helpers calculate accurately', () => {
  assert.equal(getEffectivePrice(sampleProducts[0]), 960);
  assert.equal(getDiscountPercent(sampleProducts[0]), 20);
  assert.equal(getSavingsAmount(sampleProducts[0]), 240);

  assert.equal(getEffectivePrice(sampleProducts[1]), 200);
  assert.equal(getDiscountPercent(sampleProducts[1]), 0);
  assert.equal(getSavingsAmount(sampleProducts[1]), 0);
});

test('computeTrendingMetrics aggregates live catalog numbers with zero wholesale cost dependency', () => {
  const m = computeTrendingMetrics(sampleProducts, sampleCategories);
  assert.equal(m.totalSkus, 4);
  assert.equal(m.totalAisles, 4);
  assert.equal(m.trendingCount, 2);
  assert.equal(m.bestSellerCount, 2);
  assert.equal(m.seasonalPriorityCount, 1);
  assert.equal(m.onDealCount, 3);
  assert.equal(m.avgDiscountPct, 16.7);
  assert.equal(m.inStockCount, 3);
  assert.equal(m.inStockPct, 75);
  assert.equal(m.lowStockCount, 2);
});

test('buildWaveChartData sums every product into a single demand wave', () => {
  const waves = buildWaveChartData(sampleProducts);
  assert.equal(waves.length, 6);
  const total = waves.reduce((sum, w) => sum + w.totalSkus, 0);
  assert.equal(total, sampleProducts.length);
  const school = waves.find((w) => w.id === 'back-to-school');
  assert.equal(school?.totalSkus, 1);
  assert.equal(school?.trendingSkus, 1);
  assert.equal(resolveProductWave('cat-energy').id, 'energy-tech');
});

test('buildDemandMixData returns all four demand levels totalling 100% of items', () => {
  const mix = buildDemandMixData(sampleProducts);
  assert.equal(mix.length, 4);
  assert.equal(mix.reduce((sum, d) => sum + d.count, 0), 4);
});

test('buildTopCategoryChartData orders categories by trending then SKU count', () => {
  const chart = buildTopCategoryChartData(sampleProducts, sampleCategories, 3);
  assert.equal(chart.length, 3);
  assert.equal(chart[0].trendingSkus, 1);
});

test('filterTrendingProducts2027 filters by wave, deals, query, and ranks Jan Term 1 items first', () => {
  const rankedJan = filterTrendingProducts2027(sampleProducts, { monthIndex: 0, sortBy: 'rank' });
  assert.equal(rankedJan[0].id, 'u1');
  assert.ok(scoreTrendingProduct(sampleProducts[0], 0) > scoreTrendingProduct(sampleProducts[0], 2));

  const energyOnly = filterTrendingProducts2027(sampleProducts, { waveId: 'energy-tech' });
  assert.deepEqual(energyOnly.map((p) => p.id), ['e1']);

  const dealsOnly = filterTrendingProducts2027(sampleProducts, { onlyDeals: true, sortBy: 'savings' });
  assert.deepEqual(dealsOnly.map((p) => p.id), ['e1', 'u1', 'w1']);

  const byQuery = filterTrendingProducts2027(sampleProducts, { query: 'yoga' });
  assert.deepEqual(byQuery.map((p) => p.id), ['w1']);
});

test('buildTopDeals excludes out-of-stock items', () => {
  const deals = buildTopDeals(sampleProducts, 5);
  assert.deepEqual(deals.map((p) => p.id), ['u1', 'w1']);
});
