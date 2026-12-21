import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyMarketTier, summarizeMarketTiers } from './marketTiers';

test('classifyMarketTier separates groceries, power cables, music, and high-ticket goods across value/standard/premium', () => {
  assert.equal(classifyMarketTier({ categoryId: 'cat-produce', sellingPrice: 50, name: 'Farm Fresh Sukuma Wiki' }), 'value');
  assert.equal(classifyMarketTier({ categoryId: 'cat-cereals-dry', sellingPrice: 450, name: 'Mwea Pishori Rice' }), 'standard');
  assert.equal(classifyMarketTier({ categoryId: 'cat-meat-fish', sellingPrice: 920, name: 'Cleaned Tiger Prawns' }), 'premium');

  assert.equal(classifyMarketTier({ categoryId: 'cat-cables', sellingPrice: 750, name: '3-Way Power Extension Cable' }), 'value');
  assert.equal(classifyMarketTier({ categoryId: 'cat-cables', sellingPrice: 3800, name: '6-Way Surge Protector Strip' }), 'standard');
  assert.equal(classifyMarketTier({ categoryId: 'cat-cables', sellingPrice: 18500, name: 'Industrial 3-Phase Generator Power Cable' }), 'premium');

  assert.equal(classifyMarketTier({ categoryId: 'cat-music', sellingPrice: 4900, name: 'Entry Acoustic Guitar 38"' }), 'value');
  assert.equal(classifyMarketTier({ categoryId: 'cat-music', sellingPrice: 22500, name: '61-Key Portable Digital Keyboard' }), 'standard');
  assert.equal(classifyMarketTier({ categoryId: 'cat-music', sellingPrice: 68500, name: 'Complete 5-Piece Acoustic Drum Kit' }), 'premium');
});

test('summarizeMarketTiers aggregates counts, stock units, low-stock, and inventory value accurately', () => {
  const rows = summarizeMarketTiers([
    { categoryId: 'cat-produce', sellingPrice: 100, discountedPrice: 80, availableQuantity: 20, minStockLevel: 5, name: 'Onions' },
    { categoryId: 'cat-cables', sellingPrice: 3000, discountedPrice: null, availableQuantity: 2, minStockLevel: 5, name: 'Surge Strip' },
    { categoryId: 'cat-music', sellingPrice: 65000, discountedPrice: 59000, availableQuantity: 0, minStockLevel: 2, name: 'Pro 5-Piece Drum Kit' },
  ]);

  assert.equal(rows.length, 3);
  const val = rows.find((r) => r.tier === 'value')!;
  const std = rows.find((r) => r.tier === 'standard')!;
  const prem = rows.find((r) => r.tier === 'premium')!;

  assert.equal(val.productCount, 1);
  assert.equal(val.inventoryValueKES, 1600);
  assert.equal(std.lowStockCount, 1);
  assert.equal(std.inventoryValueKES, 6000);
  assert.equal(prem.outOfStockCount, 1);
  assert.equal(prem.avgPriceKES, 59000);
});
