import test from 'node:test';
import assert from 'node:assert/strict';
import type { DeliveryLocation, DeliveryZone, Order } from '../shared/types';
import {
  aggregateOrdersByZoneAndNeighbourhood,
  calculateDynamicDeliveryFee,
  extractNeighbourhoodsForZone,
  filterLocations,
  isDuplicateLocation,
  isZoneCheckoutAllowed,
  normalizeLocationText,
} from './locations';

const sampleZone: DeliveryZone = {
  id: 'z-nbo-kil',
  county: 'Nairobi',
  town: 'Nairobi',
  estate: 'Kilimani',
  name: 'Kilimani and Hurlingham',
  branchId: 'br-nbo-kil',
  fee: 200,
  baseDistanceKm: 5,
  perKmFee: 30,
  minOrderValue: 500,
  freeDeliveryThreshold: 3500,
  etaWindow: '45 – 70 mins',
  neighbourhoods: ['Kilimani', 'Hurlingham', 'Argwings Kodhek'],
  active: true,
};

const sampleLocations: DeliveryLocation[] = [
  {
    id: 'loc-1',
    name: 'Yaya Centre',
    category: 'mall',
    county: 'Nairobi',
    zoneId: 'z-nbo-kil',
    neighbourhood: 'Kilimani',
    address: '',
    lat: null,
    lng: null,
    placeId: 'ChIJ_TEST_YAYA',
    verified: false,
    active: true,
    coordSource: 'unverified',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'loc-2',
    name: 'Quick Mart Mfangano',
    chain: 'Quickmart',
    category: 'supermarket',
    county: 'Nairobi',
    zoneId: 'z-nbo-cbd',
    neighbourhood: 'Mfangano Street',
    address: '13789 Mfangano St, Nairobi, Kenya',
    lat: null,
    lng: null,
    placeId: null,
    verified: true,
    active: true,
    coordSource: 'user_verified',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'loc-3',
    name: 'Old Inactive Shop',
    category: 'convenience_shop',
    county: 'Nairobi',
    zoneId: 'z-nbo-kil',
    neighbourhood: 'Hurlingham',
    address: '',
    lat: null,
    lng: null,
    placeId: null,
    verified: false,
    active: false,
    coordSource: 'unverified',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

test('normalizeLocationText strips punctuation and normalizes casing', () => {
  assert.equal(normalizeLocationText('  TRM - Thika Road Mall! '), 'trm thika road mall');
});

test('isDuplicateLocation catches matching name+zone and matching placeId', () => {
  assert.equal(
    isDuplicateLocation(sampleLocations, { name: 'yaya centre', zoneId: 'z-nbo-kil' })?.id,
    'loc-1'
  );
  assert.equal(
    isDuplicateLocation(sampleLocations, {
      name: 'Yaya Mall Renamed',
      zoneId: 'z-nbo-wst',
      placeId: 'ChIJ_TEST_YAYA',
    })?.id,
    'loc-1'
  );
  assert.equal(
    isDuplicateLocation(sampleLocations, { id: 'loc-1', name: 'Yaya Centre', zoneId: 'z-nbo-kil' }),
    null
  );
  assert.equal(
    isDuplicateLocation(sampleLocations, { name: 'Prestige Plaza', zoneId: 'z-nbo-kil' }),
    null
  );
});

test('calculateDynamicDeliveryFee adds per-km surcharge beyond base distance and honors waivers', () => {
  const baseOnly = calculateDynamicDeliveryFee({ zone: sampleZone, subtotalAfterDiscount: 1200, distanceKm: 3.5 });
  assert.equal(baseOnly.baseFee, 200);
  assert.equal(baseOnly.distanceFee, 0);
  assert.equal(baseOnly.totalFee, 200);

  const farDrop = calculateDynamicDeliveryFee({ zone: sampleZone, subtotalAfterDiscount: 1200, distanceKm: 7.2 });
  assert.equal(farDrop.extraKm, 2.2);
  assert.equal(farDrop.distanceFee, 90); // ceil(2.2) = 3 * 30
  assert.equal(farDrop.totalFee, 290);

  const thresholdFree = calculateDynamicDeliveryFee({ zone: sampleZone, subtotalAfterDiscount: 4000, distanceKm: 9 });
  assert.equal(thresholdFree.totalFee, 0);
  assert.equal(thresholdFree.waivedReason, 'threshold');

  const promoFree = calculateDynamicDeliveryFee({
    zone: sampleZone,
    subtotalAfterDiscount: 1500,
    distanceKm: 8,
    promoFreeDelivery: true,
  });
  assert.equal(promoFree.totalFee, 0);
  assert.equal(promoFree.waivedReason, 'promo');
});

test('isZoneCheckoutAllowed blocks paused or unsupported zones unless admin approves', () => {
  assert.equal(isZoneCheckoutAllowed(sampleZone).allowed, true);
  assert.equal(isZoneCheckoutAllowed(null).allowed, false);
  const paused = { ...sampleZone, active: false };
  assert.equal(isZoneCheckoutAllowed(paused, false).allowed, false);
  assert.equal(isZoneCheckoutAllowed(paused, true).allowed, true);
});

test('filterLocations and extractNeighbourhoodsForZone filter accurately', () => {
  const activeKil = filterLocations(sampleLocations, { zoneId: 'z-nbo-kil', activeOnly: true });
  assert.equal(activeKil.length, 1);
  assert.equal(activeKil[0].id, 'loc-1');

  const verified = filterLocations(sampleLocations, { verifiedOnly: true });
  assert.equal(verified.length, 1);
  assert.equal(verified[0].name, 'Quick Mart Mfangano');

  const hoods = extractNeighbourhoodsForZone(sampleZone, sampleLocations);
  assert.deepEqual(hoods, ['Argwings Kodhek', 'Hurlingham', 'Kilimani']);
});

test('aggregateOrdersByZoneAndNeighbourhood skips cancelled orders and sums totals', () => {
  const orders = [
    { zoneId: 'z-nbo-kil', zoneName: 'Kilimani', neighbourhood: 'Kilimani', orderStatus: 'Delivered', totalAmount: 2000, deliveryFee: 200, source: 'online' },
    { zoneId: 'z-nbo-kil', zoneName: 'Kilimani', neighbourhood: 'Hurlingham', orderStatus: 'Out for delivery', totalAmount: 1500, deliveryFee: 200, source: 'online' },
    { zoneId: 'z-nbo-kil', zoneName: 'Kilimani', neighbourhood: 'Kilimani', orderStatus: 'Cancelled', totalAmount: 9999, deliveryFee: 200, source: 'online' },
  ] as Order[];

  const agg = aggregateOrdersByZoneAndNeighbourhood(orders, [sampleZone]);
  assert.equal(agg.byZone.length, 1);
  assert.equal(agg.byZone[0].orderCount, 2);
  assert.equal(agg.byZone[0].revenue, 3500);
  assert.equal(agg.byZone[0].deliveryFees, 400);
  assert.equal(agg.byNeighbourhood.length, 2);
});
