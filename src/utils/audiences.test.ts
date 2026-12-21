import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountInfo,
  getProductAudienceTags,
  haversineDistanceKm,
  KENYA_AUDIENCE_DIRECTORY,
  productMatchesAudience,
} from './audiences';
import { calculateTransportCommission } from './locations';
import type { DeliveryZone } from '../shared/types';

test('calculateDiscountInfo computes anti-overcharge savings cleanly', () => {
  const disc = calculateDiscountInfo(20000, 17400);
  assert.equal(disc.hasDiscount, true);
  assert.equal(disc.finalPrice, 17400);
  assert.equal(disc.savingsAmount, 2600);
  assert.equal(disc.savingsPercent, 13);

  const none = calculateDiscountInfo(500, null);
  assert.equal(none.hasDiscount, false);
  assert.equal(none.finalPrice, 500);
  assert.equal(none.savingsAmount, 0);
  assert.equal(none.savingsPercent, 0);

  // Discount higher than retail price must not show fake negative savings
  const bad = calculateDiscountInfo(500, 700);
  assert.equal(bad.hasDiscount, false);
  assert.equal(bad.finalPrice, 500);
});

test('KENYA_AUDIENCE_DIRECTORY includes universities, national schools, and citizens', () => {
  assert.ok(KENYA_AUDIENCE_DIRECTORY.some((e) => e.label === 'University of Nairobi' && e.group === 'university'));
  assert.ok(KENYA_AUDIENCE_DIRECTORY.some((e) => e.label === 'Alliance High School' && e.group === 'school'));
  assert.ok(KENYA_AUDIENCE_DIRECTORY.some((e) => e.label === 'Everyday Households' && e.group === 'citizen'));
});

test('productMatchesAudience filters tagged and default category items correctly', () => {
  const laptop = { categoryId: 'cat-laptops', audienceTags: ['University of Nairobi', 'Strathmore University'] };
  assert.equal(productMatchesAudience(laptop, 'University of Nairobi'), true);
  assert.equal(productMatchesAudience(laptop, 'Alliance High School'), false);
  assert.equal(productMatchesAudience(laptop, 'all'), true);

  const football = { categoryId: 'cat-sports' };
  const defaults = getProductAudienceTags(football);
  assert.ok(defaults.includes('Alliance High School'));
  assert.equal(productMatchesAudience(football, 'Youth & Athletes'), true);
});

test('haversineDistanceKm returns realistic Nairobi distance', () => {
  // Kilimani (~ -1.2921, 36.7820) to Westlands (~ -1.2676, 36.8108) ~ 4.2 km
  const km = haversineDistanceKm({ lat: -1.2921, lng: 36.782 }, { lat: -1.2676, lng: 36.8108 });
  assert.ok(km >= 3 && km <= 6, `Expected ~4.2km, got ${km}`);
});

test('calculateTransportCommission splits distance transport, bulky fee, platform commission, and rider payout transparently', () => {
  const zone: DeliveryZone = {
    id: 'z-test',
    county: 'Nairobi',
    town: 'Nairobi',
    estate: 'Kilimani',
    name: 'Kilimani',
    branchId: 'br-nbo-kil',
    fee: 200,
    baseDistanceKm: 5,
    perKmFee: 30,
    minOrderValue: 500,
    freeDeliveryThreshold: 5000,
    etaWindow: '45 mins',
    active: true,
  };

  // 11 km -> 6 extra km * 30 = 180 distance fee; total = 200 + 180 = 380
  const normal = calculateTransportCommission({
    zone,
    subtotalAfterDiscount: 2000,
    distanceKm: 11,
    hasHeavyItems: false,
  });
  assert.equal(normal.baseFee, 200);
  assert.equal(normal.distanceFee, 180);
  assert.equal(normal.bulkyFee, 0);
  assert.equal(normal.totalFee, 380);
  assert.equal(normal.commissionRatePct, 12);
  assert.equal(normal.transportCommission + normal.riderPayout, normal.totalFee);

  // Bulky item (furniture/fridge) adds flat handling surcharge
  const heavy = calculateTransportCommission({
    zone,
    subtotalAfterDiscount: 2000,
    distanceKm: 5,
    hasHeavyItems: true,
  });
  assert.equal(heavy.bulkyFee, 350);
  assert.equal(heavy.totalFee, 550);
  assert.equal(heavy.transportCommission + heavy.riderPayout, 550);

  // Free delivery threshold waives fee cleanly
  const waived = calculateTransportCommission({
    zone,
    subtotalAfterDiscount: 6000,
    distanceKm: 8,
    hasHeavyItems: false,
  });
  assert.equal(waived.totalFee, 0);
  assert.equal(waived.waivedReason, 'threshold');
  assert.equal(waived.transportCommission, 0);
});
