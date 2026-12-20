import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateDeliveryFee,
  calculateFinancialSummary,
  calculateSalesPersonMetrics,
  classifyEmailDigest,
  estimateReadingMinutes,
  formatKES,
  generateSku,
  hasPermission,
  isValidImageUrlOrDataUrl,
  normalizeBarcode,
  normalizeKenyanPhone,
  stripHtmlToReadableText,
  validateBankAccountInput,
  validatePromoCode,
} from './commerce';
import type { DeliveryZone, OperatingExpense, Order, Promotion } from '../shared/types';

const sampleZone: DeliveryZone = {
  id: 'z-nbo-kil',
  county: 'Nairobi',
  town: 'Nairobi',
  estate: 'Kilimani',
  name: 'Kilimani & Kileleshwa',
  branchId: 'br-nbo',
  fee: 250,
  minOrderValue: 500,
  freeDeliveryThreshold: 3500,
  etaWindow: '45 - 75 mins',
  active: true,
};

const activePctPromo: Promotion = {
  id: 'p1',
  code: 'KARIBU10',
  title: 'Welcome 10%',
  description: '10% off orders above KSh 1,000',
  type: 'percentage',
  value: 10,
  minSpend: 1000,
  maxUses: 100,
  usedCount: 5,
  startsAt: '2026-01-01T00:00:00Z',
  expiresAt: '2027-12-31T23:59:59Z',
  active: true,
};

test('formatKES formats integer Kenyan shillings with grouping', () => {
  assert.equal(formatKES(1250), 'KSh 1,250');
  assert.equal(formatKES(0), 'KSh 0');
});

test('normalizeKenyanPhone handles 07, 01, +254, and rejects invalid', () => {
  assert.equal(normalizeKenyanPhone('0712 345 678'), '+254712345678');
  assert.equal(normalizeKenyanPhone('0110998877'), '+254110998877');
  assert.equal(normalizeKenyanPhone('+254722000111'), '+254722000111');
  assert.equal(normalizeKenyanPhone('12345'), null);
});

test('validatePromoCode enforces minSpend, expiry, and usage limits', () => {
  const ok = validatePromoCode(activePctPromo, 2000, '2026-06-01T00:00:00Z');
  assert.equal(ok.valid, true);
  assert.equal(ok.discountAmount, 200);

  const low = validatePromoCode(activePctPromo, 500, '2026-06-01T00:00:00Z');
  assert.equal(low.valid, false);
  assert.equal(low.discountAmount, 0);

  const expired = validatePromoCode(activePctPromo, 2000, '2029-01-01T00:00:00Z');
  assert.equal(expired.valid, false);
});

test('calculateDeliveryFee applies free delivery threshold', () => {
  assert.equal(calculateDeliveryFee(sampleZone, 1800, false), 250);
  assert.equal(calculateDeliveryFee(sampleZone, 3600, false), 0);
  assert.equal(calculateDeliveryFee(sampleZone, 800, true), 0);
});

test('calculateCartTotals computes subtotal, discount, delivery, inclusive VAT, and total', () => {
  const totals = calculateCartTotals({
    items: [
      { unitPrice: 1000, quantity: 2 },
      { unitPrice: 500, quantity: 1 },
    ],
    promo: activePctPromo,
    zone: sampleZone,
    nowIso: '2026-06-01T00:00:00Z',
  });
  assert.equal(totals.subtotal, 2500);
  assert.equal(totals.discountAmount, 250);
  assert.equal(totals.deliveryFee, 250); // 2250 < 3500
  assert.equal(totals.totalAmount, 2500); // 2250 + 250
  assert.ok(totals.taxAmount > 0);
});

test('calculateFinancialSummary excludes cancelled orders and computes P&L correctly', () => {
  const orders = [
    { subtotal: 4000, discountAmount: 200, costOfGoodsSold: 2400, totalAmount: 3800, orderStatus: 'Delivered' },
    { subtotal: 1000, discountAmount: 0, costOfGoodsSold: 700, totalAmount: 1200, orderStatus: 'Cancelled' },
    { subtotal: 500, discountAmount: 0, costOfGoodsSold: 300, totalAmount: 750, orderStatus: 'Refunded' },
  ] as Order[];
  const expenses = [
    { amount: 500 },
    { amount: 250 },
  ] as OperatingExpense[];

  const summary = calculateFinancialSummary(orders, expenses);
  assert.equal(summary.grossSalesRevenue, 4000);
  assert.equal(summary.netSalesRevenue, 3800);
  assert.equal(summary.grossProfit, 1400);
  assert.equal(summary.operatingExpenses, 750);
  assert.equal(summary.netOperatingProfit, 650);
  assert.equal(summary.refunds, 750);
  assert.equal(summary.orderCount, 1);
});

test('stripHtmlToReadableText removes scripts/styles and converts block tags safely', () => {
  const html = '<style>body{color:red}</style><h1>Weekly Digest</h1><p>Hello <b>Reader</b><br/>Line two.</p><script>alert(1)</script>';
  const text = stripHtmlToReadableText(html);
  assert.equal(text.includes('alert'), false);
  assert.equal(text.includes('color:red'), false);
  assert.ok(text.includes('Weekly Digest'));
  assert.ok(text.includes('Hello Reader'));
  assert.ok(text.includes('Line two.'));
});

test('classifyEmailDigest categorizes newsletters, orders, and general mail', () => {
  assert.equal(
    classifyEmailDigest({
      subject: 'Your M-Pesa order confirmation #ODS-1042',
      senderEmail: 'orders@doorstep.co.ke',
      snippet: 'Thank you for shopping',
      hasListUnsubscribe: false,
    }),
    'order'
  );
  assert.equal(
    classifyEmailDigest({
      subject: 'East Africa Food & Retail Weekly Issue #42',
      senderEmail: 'digest@example.org',
      snippet: 'Top stories this week',
      hasListUnsubscribe: true,
    }),
    'newsletter'
  );
});

test('generateSku, estimateReadingMinutes, and RBAC hasPermission', () => {
  assert.equal(generateSku('fresh-fruits', 14), 'ODS-FRE-0014');
  assert.equal(estimateReadingMinutes('word '.repeat(450)), 3);
  assert.equal(hasPermission('Cashier', 'products.view_cost'), false);
  assert.equal(hasPermission('Cashier', 'pos.sell'), true);
  assert.equal(hasPermission('Delivery Rider', 'delivery.assigned'), true);
  assert.equal(hasPermission('Delivery Rider', 'finance.view'), false);
  assert.equal(hasPermission('Super Administrator', 'staff.manage'), true);
  assert.equal(hasPermission('Super Administrator', 'admin.all'), true);
  assert.equal(hasPermission('Store Owner', 'admin.all'), true);
  assert.equal(hasPermission('General Manager', 'admin.all'), false);
  assert.equal(hasPermission('Inventory Manager', 'admin.all'), false);
  assert.equal(hasPermission('Cashier', 'admin.all'), false);
  assert.equal(hasPermission('Sales Attendant', 'admin.all'), false);
});

test('calculateSalesPersonMetrics computes totals, basket size, items sold, and pending prep', () => {
  const sampleOrders = [
    { source: 'pos', orderStatus: 'Delivered', totalAmount: 1500, items: [{ quantity: 2 }, { quantity: 1 }] },
    { source: 'online', orderStatus: 'Preparing', totalAmount: 2500, items: [{ quantity: 4 }] },
    { source: 'online', orderStatus: 'Cancelled', totalAmount: 900, items: [{ quantity: 3 }] },
  ] as unknown as Order[];
  const m = calculateSalesPersonMetrics(sampleOrders);
  assert.equal(m.totalSalesAmount, 4000);
  assert.equal(m.posSalesAmount, 1500);
  assert.equal(m.ordersHandled, 2);
  assert.equal(m.posTransactions, 1);
  assert.equal(m.itemsSold, 7);
  assert.equal(m.averageBasket, 2000);
  assert.equal(m.pendingPrepCount, 1);
});

test('normalizeBarcode cleans valid codes and rejects malformed strings', () => {
  assert.equal(normalizeBarcode(' 6161 1001 00003 '), '6161100100003');
  assert.equal(normalizeBarcode('ods-fre-001'), 'ODS-FRE-001');
  assert.equal(normalizeBarcode('12'), '');
  assert.equal(normalizeBarcode('bad<script>'), '');
});

test('isValidImageUrlOrDataUrl allows safe assets/data URLs and blocks javascript URIs', () => {
  assert.equal(isValidImageUrlOrDataUrl('/src/assets/images/foo.jpg'), true);
  assert.equal(isValidImageUrlOrDataUrl('https://cdn.example.com/item.webp'), true);
  assert.equal(isValidImageUrlOrDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isValidImageUrlOrDataUrl('javascript:alert(1)'), false);
  assert.equal(isValidImageUrlOrDataUrl('data:text/html;base64,PGh0bWw+'), false);
});

test('validateBankAccountInput validates Kenyan bank account fields', () => {
  const ok = validateBankAccountInput({
    bankName: 'Equity Bank',
    accountName: 'Online Doorstep Supermarket Ltd',
    accountNumber: '0120 2938 4410',
    branchName: 'Kilimani',
    paybillOrTill: '247247',
    swiftCode: 'eqblkena',
    currency: 'kes',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized?.swiftCode, 'EQBLKENA');
  assert.equal(ok.sanitized?.currency, 'KES');

  const badAcct = validateBankAccountInput({
    bankName: 'KCB',
    accountName: 'Doorstep Ltd',
    accountNumber: '12',
  });
  assert.equal(badAcct.valid, false);
});

