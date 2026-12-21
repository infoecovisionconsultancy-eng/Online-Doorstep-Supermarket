import type {
  HirePurchaseItem,
  HirePurchaseScheduleItem,
  HirePurchaseTermMonths,
  PublicProduct,
} from '../shared/types';

/** All food, beverage, grocery, personal care, baby, and cleaning categories are strictly excluded from Lipa Mdogo Mdogo. */
export const HP_EXCLUDED_CATEGORY_IDS = new Set<string>([
  'cat-produce',
  'cat-meat-fish',
  'cat-dairy-eggs',
  'cat-bakery',
  'cat-cereals-dry',
  'cat-beverages',
  'cat-snacks',
  'cat-cleaning',
  'cat-beauty',
  'cat-baby',
  'cat-frozen',
]);

/** Minimum unit selling price (KES) required for Lipa Mdogo Mdogo eligibility. */
export const HP_MIN_ITEM_PRICE_KES = 5000;

/** Strict repayment durations allowed: 4 or 5 months only. */
export const HP_ALLOWED_TERMS: readonly HirePurchaseTermMonths[] = [4, 5];

/** Transparent financing, warehousing, and reservation markup by term. */
export const HP_MARKUP_BY_TERM: Record<HirePurchaseTermMonths, number> = {
  4: 0.06, // 6% for 4 months
  5: 0.08, // 8% for 5 months
};

/** Minimum first deposit required to lock stock and activate the plan. */
export const HP_MIN_DEPOSIT_RATE = 0.25;
export const HP_MAX_DEPOSIT_RATE = 0.8;

/** Explicit pickup/delivery release rule displayed on every quote, receipt, and email. */
export function buildHirePurchaseReleasePolicy(termMonths: HirePurchaseTermMonths): string {
  return `Item(s) are reserved upon confirmed first deposit and will ONLY be released for store pickup or dispatched for delivery once 100% of the total Lipa Mdogo Mdogo amount is cleared within ${termMonths} months (KSh 0 remaining balance).`;
}

export function isHirePurchaseEligible(
  product: Pick<PublicProduct, 'categoryId' | 'sellingPrice' | 'discountedPrice' | 'status'>
): boolean {
  if (product.status === 'draft') return false;
  if (HP_EXCLUDED_CATEGORY_IDS.has(product.categoryId)) return false;
  const effectivePrice = product.discountedPrice ?? product.sellingPrice;
  return Number.isFinite(effectivePrice) && effectivePrice >= HP_MIN_ITEM_PRICE_KES;
}

export function addMonthsIso(baseIso: string, months: number): string {
  const d = new Date(baseIso);
  const targetMonth = d.getUTCMonth() + months;
  const day = d.getUTCDate();
  const next = new Date(Date.UTC(d.getUTCFullYear(), targetMonth, 1, 9, 0, 0, 0));
  const lastDayOfTargetMonth = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return next.toISOString();
}

export interface HirePurchaseQuoteCalculation {
  termMonths: HirePurchaseTermMonths;
  markupRate: number;
  cashSubtotal: number;
  markupAmount: number;
  deliveryFee: number;
  totalHirePurchasePrice: number;
  depositRate: number;
  depositAmount: number;
  balanceAfterDeposit: number;
  monthlyInstalmentAmount: number;
  releasePolicy: string;
  items: HirePurchaseItem[];
  schedule: HirePurchaseScheduleItem[];
}

export function calculateHirePurchaseQuote(input: {
  items: Array<{
    product: Pick<
      PublicProduct,
      'id' | 'sku' | 'name' | 'categoryId' | 'categoryName' | 'imageUrl' | 'unit' | 'sellingPrice' | 'discountedPrice' | 'status'
    >;
    quantity: number;
  }>;
  termMonths: HirePurchaseTermMonths;
  requestedDepositAmount?: number;
  deliveryFee?: number;
  startDateIso?: string;
}): HirePurchaseQuoteCalculation {
  const { items, termMonths, startDateIso = new Date().toISOString() } = input;
  if (!HP_ALLOWED_TERMS.includes(termMonths)) {
    throw new Error('Lipa Mdogo Mdogo plans must be cleared within 4 or 5 months only.');
  }
  if (!items.length) {
    throw new Error('Select at least one eligible item to generate a Lipa Mdogo Mdogo quote.');
  }

  for (const entry of items) {
    if (!isHirePurchaseEligible(entry.product)) {
      throw new Error(
        `"${entry.product.name}" is not eligible for Lipa Mdogo Mdogo. Only non-food items priced at KSh ${HP_MIN_ITEM_PRICE_KES.toLocaleString('en-KE')} or above qualify.`
      );
    }
    if (!Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 20) {
      throw new Error(`Invalid quantity for "${entry.product.name}".`);
    }
  }

  const markupRate = HP_MARKUP_BY_TERM[termMonths];
  const deliveryFee = Math.max(0, Math.round(input.deliveryFee ?? 0));

  let cashSubtotal = 0;
  let hpItemsTotal = 0;

  const hpItems: HirePurchaseItem[] = items.map(({ product, quantity }) => {
    const cashUnitPrice = Math.round(product.discountedPrice ?? product.sellingPrice);
    const cashLineTotal = cashUnitPrice * quantity;
    const hpLineTotal = Math.round(cashLineTotal * (1 + markupRate));
    cashSubtotal += cashLineTotal;
    hpItemsTotal += hpLineTotal;
    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      categoryName: product.categoryName,
      imageUrl: product.imageUrl,
      unit: product.unit,
      quantity,
      cashUnitPrice,
      cashLineTotal,
      hpLineTotal,
    };
  });

  const markupAmount = hpItemsTotal - cashSubtotal;
  const totalHirePurchasePrice = hpItemsTotal + deliveryFee;

  const minDeposit = Math.ceil(totalHirePurchasePrice * HP_MIN_DEPOSIT_RATE);
  const maxDeposit = Math.floor(totalHirePurchasePrice * HP_MAX_DEPOSIT_RATE);

  let depositAmount = minDeposit;
  if (typeof input.requestedDepositAmount === 'number' && Number.isFinite(input.requestedDepositAmount)) {
    const rounded = Math.round(input.requestedDepositAmount);
    if (rounded < minDeposit) {
      throw new Error(
        `Minimum first deposit is KSh ${minDeposit.toLocaleString('en-KE')} (${Math.round(HP_MIN_DEPOSIT_RATE * 100)}% of total Lipa Mdogo Mdogo price).`
      );
    }
    if (rounded > maxDeposit) {
      throw new Error(
        `First deposit cannot exceed KSh ${maxDeposit.toLocaleString('en-KE')} (${Math.round(HP_MAX_DEPOSIT_RATE * 100)}%). For full upfront payment, use regular checkout.`
      );
    }
    depositAmount = rounded;
  }

  const depositRate = Number((depositAmount / totalHirePurchasePrice).toFixed(4));
  const balanceAfterDeposit = totalHirePurchasePrice - depositAmount;
  const baseMonthly = Math.floor(balanceAfterDeposit / termMonths);
  const remainder = balanceAfterDeposit - baseMonthly * termMonths;

  const schedule: HirePurchaseScheduleItem[] = [];
  for (let i = 1; i <= termMonths; i += 1) {
    const amountDue = i === termMonths ? baseMonthly + remainder : baseMonthly;
    schedule.push({
      instalmentNumber: i,
      label: `Month ${i} Instalment`,
      dueDate: addMonthsIso(startDateIso, i),
      amountDue,
      amountPaid: 0,
      status: 'Pending',
      paidAt: null,
      reminderSentAt: null,
      overdueNoticeSentAt: null,
    });
  }

  return {
    termMonths,
    markupRate,
    cashSubtotal,
    markupAmount,
    deliveryFee,
    totalHirePurchasePrice,
    depositRate,
    depositAmount,
    balanceAfterDeposit,
    monthlyInstalmentAmount: baseMonthly,
    releasePolicy: buildHirePurchaseReleasePolicy(termMonths),
    items: hpItems,
    schedule,
  };
}

/**
 * Re-applies total verified amount paid across deposit + monthly schedule entries
 * so balances, statuses, and nextDueDate always stay exact and authoritative.
 */
export function applyVerifiedTotalToSchedule(input: {
  totalHirePurchasePrice: number;
  depositAmount: number;
  totalPaid: number;
  schedule: HirePurchaseScheduleItem[];
  nowIso?: string;
}): {
  remainingBalance: number;
  nextDueDate: string | null;
  hasOverdue: boolean;
  isCleared: boolean;
  updatedSchedule: HirePurchaseScheduleItem[];
} {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nowMs = new Date(nowIso).getTime();
  const clampedPaid = Math.min(input.totalHirePurchasePrice, Math.max(0, Math.round(input.totalPaid)));
  const remainingBalance = Math.max(0, input.totalHirePurchasePrice - clampedPaid);
  let poolForInstalments = Math.max(0, clampedPaid - input.depositAmount);

  let hasOverdue = false;
  let nextDueDate: string | null = null;

  const updatedSchedule: HirePurchaseScheduleItem[] = input.schedule.map((row) => {
    const allocated = Math.min(row.amountDue, poolForInstalments);
    poolForInstalments = Math.max(0, poolForInstalments - allocated);

    let status: HirePurchaseScheduleItem['status'] = 'Pending';
    let paidAt = row.paidAt ?? null;
    if (allocated >= row.amountDue) {
      status = 'Paid';
      if (!paidAt) paidAt = nowIso;
    } else {
      const dueMs = new Date(row.dueDate).getTime();
      if (nowMs > dueMs) {
        status = 'Overdue';
        hasOverdue = true;
      } else if (allocated > 0) {
        status = 'Partial';
      } else {
        status = 'Pending';
      }
      if (!nextDueDate) nextDueDate = row.dueDate;
    }

    return {
      ...row,
      amountPaid: allocated,
      status,
      paidAt,
    };
  });

  // If deposit hasn't been covered yet, plan is waiting for deposit rather than overdue instalments unless due date passed
  if (clampedPaid < input.depositAmount && !nextDueDate && updatedSchedule.length > 0) {
    nextDueDate = updatedSchedule[0].dueDate;
  }

  return {
    remainingBalance,
    nextDueDate: remainingBalance === 0 ? null : nextDueDate,
    hasOverdue: remainingBalance === 0 ? false : hasOverdue,
    isCleared: remainingBalance === 0,
    updatedSchedule,
  };
}

export interface AlertCandidate {
  kind: 'due_reminder' | 'overdue_alert';
  instalment: HirePurchaseScheduleItem;
  daysDiff: number; // negative => overdue by |daysDiff|, positive/0 => due in daysDiff
}

/** Finds unpaid instalments that are overdue OR due within `dueSoonDays` and haven't had that alert sent yet (or last sent > 24h ago). */
export function findDueOrOverdueInstalments(
  schedule: HirePurchaseScheduleItem[],
  nowIso: string = new Date().toISOString(),
  dueSoonDays: number = 3
): AlertCandidate[] {
  const nowMs = new Date(nowIso).getTime();
  const dayMs = 86_400_000;
  const results: AlertCandidate[] = [];

  for (const row of schedule) {
    if (row.status === 'Paid' || row.amountPaid >= row.amountDue) continue;
    const dueMs = new Date(row.dueDate).getTime();
    const diffDays = Math.ceil((dueMs - nowMs) / dayMs);

    if (nowMs > dueMs) {
      const lastSent = row.overdueNoticeSentAt ? new Date(row.overdueNoticeSentAt).getTime() : 0;
      if (nowMs - lastSent > dayMs) {
        results.push({ kind: 'overdue_alert', instalment: row, daysDiff: diffDays });
      }
    } else if (diffDays <= dueSoonDays) {
      const lastSent = row.reminderSentAt ? new Date(row.reminderSentAt).getTime() : 0;
      if (nowMs - lastSent > dayMs) {
        results.push({ kind: 'due_reminder', instalment: row, daysDiff: diffDays });
      }
    }
  }
  return results;
}
