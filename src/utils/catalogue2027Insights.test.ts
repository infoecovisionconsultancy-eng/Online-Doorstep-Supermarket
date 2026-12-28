import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeoKeywords,
  calculateProductProfit,
  classifyDemandLevel,
  classifyProcurementMode,
  isRegulatedHealthItem,
} from './catalogue2027Insights';

test('calculateProductProfit calculates gross profit, gross margin, and estimated net profit', () => {
  const res = calculateProductProfit(120, 200, null, 0.06);
  assert.equal(res.effectivePrice, 200);
  assert.equal(res.grossProfit, 80);
  assert.equal(res.grossMarginPct, 40);
  assert.equal(res.estOperatingCost, 12);
  assert.equal(res.estNetProfit, 68);
});

test('calculateProductProfit uses valid discountedPrice when lower than sellingPrice', () => {
  const res = calculateProductProfit(100, 250, 200, 0.05);
  assert.equal(res.effectivePrice, 200);
  assert.equal(res.grossProfit, 100);
  assert.equal(res.grossMarginPct, 50);
  assert.equal(res.estNetProfit, 90);
});

test('classifyDemandLevel prioritizes seasonal school items and very-high staples', () => {
  assert.equal(classifyDemandLevel({ categoryId: 'cat-uniforms', name: 'White Shirt' }), 'Seasonal');
  assert.equal(classifyDemandLevel({ categoryId: 'cat-books', name: 'A4 Exercise Book' }), 'Seasonal');
  assert.equal(classifyDemandLevel({ categoryId: 'cat-cereals-dry', name: 'Maize Meal' }), 'Very High');
  assert.equal(classifyDemandLevel({ categoryId: 'cat-beauty', name: 'Body Lotion' }), 'High');
});

test('classifyProcurementMode groups categories correctly', () => {
  assert.equal(classifyProcurementMode('cat-produce'), 'Short Shelf Life');
  assert.equal(classifyProcurementMode('cat-dairy-eggs'), 'Cold / Careful Storage');
  assert.equal(classifyProcurementMode('cat-uniforms'), 'Seasonal Priority');
  assert.equal(classifyProcurementMode('cat-clean'), 'Bulk Purchase');
});

test('isRegulatedHealthItem distinguishes first-aid/thermometers from ordinary fitness goods', () => {
  assert.equal(isRegulatedHealthItem({ categoryId: 'cat-wellness', name: 'Digital Clinical Thermometer' }), true);
  assert.equal(isRegulatedHealthItem({ categoryId: 'cat-wellness', name: 'Compact Home First-Aid Kit' }), true);
  assert.equal(isRegulatedHealthItem({ categoryId: 'cat-wellness', name: 'Insulated Stainless Water Bottle' }), false);
});

test('buildSeoKeywords includes product name, category, brand, and Kenya delivery cues', () => {
  const kw = buildSeoKeywords({ name: 'Pishori Rice 2kg', categoryName: 'Cereals and dry foods', brand: 'Mwea' });
  assert.match(kw, /Pishori Rice 2kg/);
  assert.match(kw, /Kenya/);
  assert.match(kw, /Online Doorstep Supermarket/);
});
