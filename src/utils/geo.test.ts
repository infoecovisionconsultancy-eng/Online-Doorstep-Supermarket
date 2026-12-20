import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAIROBI_CENTER,
  calculateHaversineKm,
  estimateEtaMinutes,
  formatCoordPair,
  formatGpsUpdatedAgo,
  isMapsQuotaError,
  isValidCoordinate,
} from './geo';

test('isValidCoordinate accepts valid WGS84 coordinates and rejects invalid values', () => {
  assert.equal(isValidCoordinate(-1.2921, 36.8219), true);
  assert.equal(isValidCoordinate(90, 180), true);
  assert.equal(isValidCoordinate(-90, -180), true);
  assert.equal(isValidCoordinate(91, 36.8), false);
  assert.equal(isValidCoordinate(-1.29, 181), false);
  assert.equal(isValidCoordinate(NaN, 36.8), false);
  assert.equal(isValidCoordinate('-1.29', '36.82'), false);
});

test('calculateHaversineKm returns accurate Nairobi urban distance', () => {
  const same = calculateHaversineKm(NAIROBI_CENTER, NAIROBI_CENTER);
  assert.equal(same, 0);

  const km = calculateHaversineKm(
    { lat: -1.2921, lng: 36.8219 },
    { lat: -1.2675, lng: 36.8112 }
  );
  assert.ok(km > 2.5 && km < 4, `Expected ~3 km, got ${km}`);
});

test('estimateEtaMinutes handles arrival floor, custom speed, and fallback speed', () => {
  assert.equal(estimateEtaMinutes(0.02, 20), 1);
  assert.equal(estimateEtaMinutes(11, 22), 30);
  assert.equal(estimateEtaMinutes(4.4, null), 12);
  assert.equal(estimateEtaMinutes(4.4, 2), 12);
});

test('formatGpsUpdatedAgo renders readable relative timestamps', () => {
  const now = Date.parse('2026-12-20T08:00:00.000Z');
  assert.equal(formatGpsUpdatedAgo('2026-12-20T07:59:55.000Z', now), 'Just now');
  assert.equal(formatGpsUpdatedAgo('2026-12-20T07:59:20.000Z', now), '40s ago');
  assert.equal(formatGpsUpdatedAgo('2026-12-20T07:53:00.000Z', now), '7m ago');
  assert.equal(formatGpsUpdatedAgo('2026-12-20T05:00:00.000Z', now), '3h ago');
  assert.equal(formatGpsUpdatedAgo('bad-date', now), 'Recently');
});

test('formatCoordPair formats coordinates to 5 decimal places', () => {
  assert.equal(formatCoordPair({ lat: -1.2921, lng: 36.8219 }), '-1.29210, 36.82190');
});

test('isMapsQuotaError flags quota errors without false positives', () => {
  assert.equal(isMapsQuotaError(new Error('RESOURCE_EXHAUSTED')), true);
  assert.equal(isMapsQuotaError('HTTP 429 too many requests'), true);
  assert.equal(isMapsQuotaError('OverQuotaMapError'), true);
  assert.equal(isMapsQuotaError('No route found.'), false);
  assert.equal(isMapsQuotaError('Network timeout'), false);
});
