import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVerifiedTotalToSchedule,
  calculateHirePurchaseQuote,
  findDueOrOverdueInstalments,
  isHirePurchaseEligible,
} from './hirePurchase';

const sampleLaptop = {
  id: 'prod-laptop-1',
  sku: 'ODS-LAP-001',
  name: 'HP Pavilion 15 Core i5',
  categoryId: 'cat-laptops',
  categoryName: 'Laptops & Computing',
  imageUrl: '/img/laptop.jpg',
  unit: '1 Unit',
  sellingPrice: 74900,
  discountedPrice: 66900,
  status: 'active' as const,
};

const sampleSofa = {
  id: 'prod-sofa-1',
  sku: 'ODS-FUR-001',
  name: 'Olive Velvet 3-Seater Sofa',
  categoryId: 'cat-furniture',
  categoryName: 'Furniture',
  imageUrl: '/img/sofa.jpg',
  unit: '1 Unit',
  sellingPrice: 49900,
  discountedPrice: 44900,
  status: 'active' as const,
};

const sampleMaizeMeal = {
  id: 'prod-food-1',
  sku: 'ODS-CER-001',
  name: 'Bulk Maize Meal Bale',
  categoryId: 'cat-cereals-dry',
  categoryName: 'Cereals and dry foods',
  imageUrl: '/img/meal.jpg',
  unit: '1 Bale',
  sellingPrice: 12000,
  discountedPrice: 11200,
  status: 'active' as const,
};

const cheapAccessory = {
  id: 'prod-acc-1',
  sku: 'ODS-ACC-001',
  name: 'USB-C Braided Cable',
  categoryId: 'cat-accessories',
  categoryName: 'Accessories',
  imageUrl: '/img/cable.jpg',
  unit: '1 Piece',
  sellingPrice: 1200,
  discountedPrice: 990,
  status: 'active' as const,
};

test('isHirePurchaseEligible excludes all food stuff and items under KES 5,000', () => {
  assert.equal(isHirePurchaseEligible(sampleLaptop), true);
  assert.equal(isHirePurchaseEligible(sampleSofa), true);
  assert.equal(isHirePurchaseEligible(sampleMaizeMeal), false);
  assert.equal(isHirePurchaseEligible(cheapAccessory), false);
  assert.equal(isHirePurchaseEligible({ ...sampleLaptop, status: 'draft' }), false);
});

test('calculateHirePurchaseQuote rejects food items and invalid terms', () => {
  assert.throws(() =>
    calculateHirePurchaseQuote({
      items: [{ product: sampleMaizeMeal, quantity: 1 }],
      termMonths: 4,
    })
  );
  assert.throws(() =>
    calculateHirePurchaseQuote({
      items: [{ product: sampleLaptop, quantity: 1 }],
      termMonths: 6 as 4,
    })
  );
});

test('calculateHirePurchaseQuote computes exact shilling totals for 4 and 5 month plans', () => {
  const q4 = calculateHirePurchaseQuote({
    items: [{ product: sampleLaptop, quantity: 1 }],
    termMonths: 4,
    startDateIso: '2026-01-15T09:00:00.000Z',
  });
  assert.equal(q4.cashSubtotal, 66900);
  assert.equal(q4.markupAmount, Math.round(66900 * 1.06) - 66900);
  assert.equal(q4.schedule.length, 4);
  const sum4 = q4.depositAmount + q4.schedule.reduce((s, r) => s + r.amountDue, 0);
  assert.equal(sum4, q4.totalHirePurchasePrice);
  assert.match(q4.releasePolicy, /4 months/);
  assert.match(q4.releasePolicy, /ONLY be released/);

  const q5 = calculateHirePurchaseQuote({
    items: [{ product: sampleSofa, quantity: 1 }],
    termMonths: 5,
    requestedDepositAmount: 18000,
    deliveryFee: 850,
    startDateIso: '2026-01-15T09:00:00.000Z',
  });
  assert.equal(q5.schedule.length, 5);
  assert.equal(q5.depositAmount, 18000);
  const sum5 = q5.depositAmount + q5.schedule.reduce((s, r) => s + r.amountDue, 0);
  assert.equal(sum5, q5.totalHirePurchasePrice);
  assert.match(q5.releasePolicy, /5 months/);
});

test('applyVerifiedTotalToSchedule tracks deposit, partial, overdue, and full clearance accurately', () => {
  const q = calculateHirePurchaseQuote({
    items: [{ product: sampleSofa, quantity: 1 }],
    termMonths: 4,
    startDateIso: '2026-01-01T09:00:00.000Z',
  });

  // After paying deposit + Month 1, with date past Month 2 due date
  const afterM1 = applyVerifiedTotalToSchedule({
    totalHirePurchasePrice: q.totalHirePurchasePrice,
    depositAmount: q.depositAmount,
    totalPaid: q.depositAmount + q.schedule[0].amountDue,
    schedule: q.schedule,
    nowIso: '2026-03-10T09:00:00.000Z',
  });
  assert.equal(afterM1.updatedSchedule[0].status, 'Paid');
  assert.equal(afterM1.updatedSchedule[1].status, 'Overdue');
  assert.equal(afterM1.hasOverdue, true);
  assert.equal(afterM1.isCleared, false);
  assert.equal(afterM1.remainingBalance, q.totalHirePurchasePrice - (q.depositAmount + q.schedule[0].amountDue));

  // Full clearance sets remaining balance strictly to 0 and clears overdue
  const cleared = applyVerifiedTotalToSchedule({
    totalHirePurchasePrice: q.totalHirePurchasePrice,
    depositAmount: q.depositAmount,
    totalPaid: q.totalHirePurchasePrice + 500, // clamped
    schedule: q.schedule,
    nowIso: '2026-04-20T09:00:00.000Z',
  });
  assert.equal(cleared.remainingBalance, 0);
  assert.equal(cleared.hasOverdue, false);
  assert.equal(cleared.isCleared, true);
  assert.equal(cleared.nextDueDate, null);
});

test('findDueOrOverdueInstalments flags due-soon and overdue items without spamming', () => {
  const q = calculateHirePurchaseQuote({
    items: [{ product: sampleSofa, quantity: 1 }],
    termMonths: 4,
    startDateIso: '2026-01-10T09:00:00.000Z',
  });
  const checked = applyVerifiedTotalToSchedule({
    totalHirePurchasePrice: q.totalHirePurchasePrice,
    depositAmount: q.depositAmount,
    totalPaid: q.depositAmount,
    schedule: q.schedule,
    nowIso: '2026-02-15T09:00:00.000Z',
  });
  const alerts = findDueOrOverdueInstalments(checked.updatedSchedule, '2026-02-15T09:00:00.000Z', 3);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].kind, 'overdue_alert');
  assert.equal(alerts[0].instalment.instalmentNumber, 1);

  // Marking notice sent suppresses duplicate within 24h
  checked.updatedSchedule[0].overdueNoticeSentAt = '2026-02-15T08:00:00.000Z';
  const suppressed = findDueOrOverdueInstalments(checked.updatedSchedule, '2026-02-15T09:00:00.000Z', 3);
  assert.equal(suppressed.length, 0);

  // Due-soon within 3 days
  const dueSoon = findDueOrOverdueInstalments(q.schedule, '2026-02-08T09:00:00.000Z', 3);
  assert.equal(dueSoon.length, 1);
  assert.equal(dueSoon[0].kind, 'due_reminder');
});
