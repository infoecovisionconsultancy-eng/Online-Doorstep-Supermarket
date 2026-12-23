import assert from 'node:assert/strict';
import test from 'node:test';
import type { Order, PublicProduct } from '../shared/types';
import {
  buildSalesReportCsv,
  escapeCsvCell,
  pickHomeHighlights,
  summarizeEcosystemUsers,
  summarizeSalesByPeriod,
} from './reporting';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: overrides.id ?? 'ord-1',
    orderNumber: overrides.orderNumber ?? 'ODS-1001',
    source: overrides.source ?? 'online',
    branchId: 'br-nbo-kil',
    customerId: 'cust-1',
    customerName: overrides.customerName ?? 'Amina Otieno',
    customerEmail: 'amina@example.com',
    customerPhone: '+254712345678',
    zoneId: 'z-nbo-kil',
    zoneName: 'Kilimani',
    deliveryAddress: 'Argwings Kodhek Rd',
    landmark: 'Yaya Centre',
    deliveryDate: '2026-12-22',
    timeSlot: '14:00 - 16:00',
    deliveryInstructions: '',
    contactBeforeArrival: true,
    items: [],
    subtotal: 2000,
    discountAmount: 200,
    promoCode: 'KARIBU10',
    deliveryFee: 150,
    taxAmount: 0,
    totalAmount: 1950,
    costOfGoodsSold: 1200,
    paymentMethod: 'mpesa',
    paymentStatus: 'Successful',
    paymentReference: 'MPESA123',
    orderStatus: 'Delivered',
    riderId: null,
    riderName: null,
    deliveryConfirmationCode: '1234',
    deliveryProofNote: null,
    activity: [],
    createdAt: '2026-12-22T10:00:00.000Z',
    isDemoData: true,
    ...overrides,
  };
}

function makeProduct(overrides: Partial<PublicProduct>): PublicProduct {
  return {
    id: overrides.id ?? 'p-1',
    sku: 'SKU-1',
    barcode: '6161100000010',
    name: overrides.name ?? 'Product',
    slug: 'product',
    description: 'Fresh Kenyan item',
    imageUrl: '/img.jpg',
    categoryId: 'cat-1',
    categoryName: 'Groceries',
    categorySlug: 'groceries',
    subcategory: 'General',
    brand: 'Doorstep',
    sellingPrice: 1000,
    discountedPrice: null,
    availableQuantity: 10,
    minStockLevel: 2,
    unit: '1 pc',
    weight: '1 kg',
    expiryDate: null,
    status: 'active',
    featured: false,
    bestSeller: false,
    newArrival: false,
    trending: false,
    variations: [],
    branchStock: {},
    rating: 4.5,
    reviewCount: 5,
    isDemoData: true,
    ...overrides,
  };
}

test('summarizeSalesByPeriod filters by daily, weekly, and monthly windows and excludes cancelled orders', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const orders: Order[] = [
    makeOrder({ id: '1', createdAt: '2026-12-22T06:00:00.000Z', totalAmount: 1000, deliveryFee: 100, costOfGoodsSold: 600, paymentMethod: 'mpesa', source: 'online' }),
    makeOrder({ id: '2', createdAt: '2026-12-19T12:00:00.000Z', totalAmount: 2000, deliveryFee: 0, costOfGoodsSold: 1400, paymentMethod: 'cod', source: 'pos' }),
    makeOrder({ id: '3', createdAt: '2026-12-01T12:00:00.000Z', totalAmount: 3000, deliveryFee: 200, costOfGoodsSold: 1800, paymentMethod: 'bank_transfer', source: 'online' }),
    makeOrder({ id: '4', createdAt: '2026-12-22T08:00:00.000Z', totalAmount: 9999, orderStatus: 'Cancelled' }),
    makeOrder({ id: '5', createdAt: '2026-10-01T12:00:00.000Z', totalAmount: 5000 }),
  ];

  const daily = summarizeSalesByPeriod(orders, 'daily', now);
  assert.equal(daily.orderCount, 1);
  assert.equal(daily.grossSalesKES, 1000);
  assert.equal(daily.grossProfitKES, 300); // (1000 - 100) - 600
  assert.equal(daily.paymentBreakdown.mpesa, 1000);

  const weekly = summarizeSalesByPeriod(orders, 'weekly', now);
  assert.equal(weekly.orderCount, 2);
  assert.equal(weekly.grossSalesKES, 3000);
  assert.equal(weekly.onlineCount, 1);
  assert.equal(weekly.posCount, 1);

  const monthly = summarizeSalesByPeriod(orders, 'monthly', now);
  assert.equal(monthly.orderCount, 3);
  assert.equal(monthly.grossSalesKES, 6000);
  assert.equal(monthly.paymentBreakdown.bank_transfer, 3000);
});

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD|"/c calc"!A0'), `"'=CMD|""/c calc""!A0"`);
  assert.equal(escapeCsvCell('+254712345678'), `"'+254712345678"`);
  assert.equal(escapeCsvCell('Normal Item'), '"Normal Item"');

  const csv = buildSalesReportCsv(
    [makeOrder({ customerName: '=HYPERLINK("http://evil")', createdAt: '2026-12-22T10:00:00.000Z' })],
    'daily',
    new Date('2026-12-22T12:00:00.000Z')
  );
  assert.match(csv, /"'=HYPERLINK/);
});

test('summarizeEcosystemUsers groups customers, admins, attendants, and riders accurately', () => {
  const summary = summarizeEcosystemUsers({
    customersCount: 14,
    staff: [
      { role: 'Super Administrator', active: true },
      { role: 'Accountant', active: true },
      { role: 'Cashier', active: true },
      { role: 'Sales Attendant', active: true },
      { role: 'Sales Attendant', active: false },
    ],
    riders: [
      { status: 'Available' },
      { status: 'Available' },
      { status: 'On Delivery' },
    ],
  });
  assert.deepEqual(summary, {
    customers: 14,
    admins: 2,
    attendants: 2,
    riders: 3,
    ridersAvailable: 2,
    ridersOnDelivery: 1,
  });
});

test('pickHomeHighlights ranks best sellers, biggest discounts, new arrivals, and recommended picks', () => {
  const list = [
    makeProduct({ id: 'a', bestSeller: true, reviewCount: 40, sellingPrice: 1000, discountedPrice: 900 }),
    makeProduct({ id: 'b', sellingPrice: 1000, discountedPrice: 600, trending: true }),
    makeProduct({ id: 'c', newArrival: true, rating: 4.9 }),
    makeProduct({ id: 'd', featured: true, trending: true, rating: 4.8 }),
    makeProduct({ id: 'e', status: 'draft', bestSeller: true, reviewCount: 999 }),
  ];
  const h = pickHomeHighlights(list, 2);
  assert.equal(h.bestSellers[0].id, 'a');
  assert.equal(h.specialOffers[0].id, 'b'); // 40% off beats 10% off
  assert.equal(h.newArrivals[0].id, 'c');
  assert.ok(h.recommended.every((p) => p.status !== 'draft'));
});
