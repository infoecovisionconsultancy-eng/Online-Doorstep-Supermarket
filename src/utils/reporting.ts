import type { Order, PaymentMethod, PublicProduct, Rider, StaffMember } from '../shared/types';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface SalesPeriodSummary {
  period: ReportPeriod;
  label: string;
  windowDays: number;
  orderCount: number;
  paidOrderCount: number;
  onlineCount: number;
  posCount: number;
  grossSalesKES: number;
  deliveryFeesKES: number;
  discountTotalKES: number;
  estimatedCogsKES: number;
  grossProfitKES: number;
  grossMarginPct: number;
  avgOrderValueKES: number;
  paymentBreakdown: Record<PaymentMethod, number>;
}

export interface EcosystemSummary {
  customers: number;
  admins: number;
  attendants: number;
  riders: number;
  ridersAvailable: number;
  ridersOnDelivery: number;
}

export interface HomeProductHighlights {
  bestSellers: PublicProduct[];
  specialOffers: PublicProduct[];
  newArrivals: PublicProduct[];
  recommended: PublicProduct[];
}

const EXCLUDED_STATUSES = new Set(['Cancelled', 'Returned', 'Refunded']);

const PERIOD_META: Record<ReportPeriod, { label: string; windowDays: number }> = {
  daily: { label: 'Daily (Last 24 Hours)', windowDays: 1 },
  weekly: { label: 'Weekly (Last 7 Days)', windowDays: 7 },
  monthly: { label: 'Monthly (Last 30 Days)', windowDays: 30 },
};

export function isValidRevenueOrder(order: Pick<Order, 'orderStatus'>): boolean {
  return !EXCLUDED_STATUSES.has(order.orderStatus);
}

export function filterOrdersByPeriod(orders: Order[], period: ReportPeriod, now: Date = new Date()): Order[] {
  const { windowDays } = PERIOD_META[period];
  const cutoffMs = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  return orders.filter((order) => {
    const createdMs = Date.parse(order.createdAt);
    return Number.isFinite(createdMs) && createdMs >= cutoffMs && createdMs <= now.getTime() + 60_000;
  });
}

export function summarizeSalesByPeriod(
  orders: Order[],
  period: ReportPeriod,
  now: Date = new Date()
): SalesPeriodSummary {
  const meta = PERIOD_META[period];
  const valid = filterOrdersByPeriod(orders, period, now).filter(isValidRevenueOrder);

  const paymentBreakdown: Record<PaymentMethod, number> = {
    mpesa: 0,
    cod: 0,
    bank_transfer: 0,
    card: 0,
  };

  let grossSalesKES = 0;
  let deliveryFeesKES = 0;
  let discountTotalKES = 0;
  let estimatedCogsKES = 0;
  let paidOrderCount = 0;
  let onlineCount = 0;
  let posCount = 0;

  for (const order of valid) {
    const total = Number(order.totalAmount) || 0;
    const delivery = Number(order.deliveryFee) || 0;
    const discount = Number(order.discountAmount) || 0;
    const cogs = Number(order.costOfGoodsSold) || 0;

    grossSalesKES += total;
    deliveryFeesKES += delivery;
    discountTotalKES += discount;
    estimatedCogsKES += cogs;
    if (order.paymentStatus === 'Successful' || order.orderStatus === 'Paid' || order.orderStatus === 'Delivered') {
      paidOrderCount += 1;
    }
    if (order.source === 'pos') posCount += 1;
    else onlineCount += 1;

    if (order.paymentMethod in paymentBreakdown) {
      paymentBreakdown[order.paymentMethod] += total;
    }
  }

  const netProductRevenue = Math.max(0, grossSalesKES - deliveryFeesKES);
  const grossProfitKES = Math.round(netProductRevenue - estimatedCogsKES);
  const grossMarginPct = netProductRevenue > 0 ? Math.round((grossProfitKES / netProductRevenue) * 1000) / 10 : 0;
  const avgOrderValueKES = valid.length > 0 ? Math.round(grossSalesKES / valid.length) : 0;

  return {
    period,
    label: meta.label,
    windowDays: meta.windowDays,
    orderCount: valid.length,
    paidOrderCount,
    onlineCount,
    posCount,
    grossSalesKES: Math.round(grossSalesKES),
    deliveryFeesKES: Math.round(deliveryFeesKES),
    discountTotalKES: Math.round(discountTotalKES),
    estimatedCogsKES: Math.round(estimatedCogsKES),
    grossProfitKES,
    grossMarginPct,
    avgOrderValueKES,
    paymentBreakdown,
  };
}

/** Prevents spreadsheet formula injection (CWE-1236) in exported CSV cells. */
export function escapeCsvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSalesReportCsv(orders: Order[], period: ReportPeriod, now: Date = new Date()): string {
  const scoped = filterOrdersByPeriod(orders, period, now);
  const headers = [
    'Order Number',
    'Date (UTC)',
    'Source',
    'Customer Name',
    'Zone / County',
    'Status',
    'Payment Method',
    'Payment Status',
    'Subtotal (KES)',
    'Discount (KES)',
    'Delivery Fee (KES)',
    'Total (KES)',
    'COGS (KES)',
  ];
  const rows = scoped.map((o) => [
    o.orderNumber,
    o.createdAt,
    o.source,
    o.customerName,
    o.county ? `${o.county} - ${o.zoneName}` : o.zoneName,
    o.orderStatus,
    o.paymentMethod,
    o.paymentStatus,
    o.subtotal,
    o.discountAmount,
    o.deliveryFee,
    o.totalAmount,
    o.costOfGoodsSold,
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

const ADMIN_ROLES = new Set(['Super Administrator', 'Store Owner', 'General Manager', 'Accountant', 'Inventory Manager']);
const ATTENDANT_ROLES = new Set(['Cashier', 'Sales Attendant', 'Warehouse Staff', 'Customer Support Agent']);

export function summarizeEcosystemUsers(input: {
  customersCount: number;
  staff: Pick<StaffMember, 'role' | 'active'>[];
  riders: Pick<Rider, 'status'>[];
}): EcosystemSummary {
  const activeStaff = input.staff.filter((s) => s.active);
  const admins = activeStaff.filter((s) => ADMIN_ROLES.has(s.role)).length;
  const attendants = activeStaff.filter((s) => ATTENDANT_ROLES.has(s.role)).length;
  const riders = input.riders.length;
  const ridersAvailable = input.riders.filter((r) => r.status === 'Available').length;
  const ridersOnDelivery = input.riders.filter((r) => r.status === 'On Delivery').length;
  return {
    customers: Math.max(0, input.customersCount),
    admins,
    attendants,
    riders,
    ridersAvailable,
    ridersOnDelivery,
  };
}

function getSavingsPct(p: PublicProduct): number {
  if (!p.discountedPrice || p.discountedPrice >= p.sellingPrice || p.sellingPrice <= 0) return 0;
  return ((p.sellingPrice - p.discountedPrice) / p.sellingPrice) * 100;
}

function pickDiverseByCategory(sorted: PublicProduct[], limit: number): PublicProduct[] {
  const picked: PublicProduct[] = [];
  const usedCats = new Set<string>();
  const deferred: PublicProduct[] = [];

  for (const item of sorted) {
    if (picked.length >= limit) break;
    if (!usedCats.has(item.categoryId)) {
      usedCats.add(item.categoryId);
      picked.push(item);
    } else {
      deferred.push(item);
    }
  }
  for (const item of deferred) {
    if (picked.length >= limit) break;
    picked.push(item);
  }
  return picked;
}

export function pickHomeHighlights(products: PublicProduct[], limit = 4): HomeProductHighlights {
  const active = products.filter((p) => p.status !== 'draft');

  const bestSellersSorted = [...active].sort((a, b) => {
    if (Number(b.bestSeller) !== Number(a.bestSeller)) return Number(b.bestSeller) - Number(a.bestSeller);
    if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
    return b.rating - a.rating;
  });
  const bestSellers = pickDiverseByCategory(bestSellersSorted, limit);

  const offersSorted = [...active]
    .filter((p) => getSavingsPct(p) > 0)
    .sort((a, b) => getSavingsPct(b) - getSavingsPct(a));
  const specialOffers = pickDiverseByCategory(offersSorted, limit);

  const newArrivalsSorted = [...active].sort((a, b) => {
    if (Number(b.newArrival) !== Number(a.newArrival)) return Number(b.newArrival) - Number(a.newArrival);
    return Number(b.trending) - Number(a.trending);
  });
  const newArrivals = pickDiverseByCategory(newArrivalsSorted, limit);

  const seenIds = new Set([...bestSellers.map((p) => p.id), ...newArrivals.map((p) => p.id)]);
  const recommendedPool = [...active].sort((a, b) => {
    const scoreA = (a.trending ? 2 : 0) + (a.featured ? 1.5 : 0) + a.rating * 0.5;
    const scoreB = (b.trending ? 2 : 0) + (b.featured ? 1.5 : 0) + b.rating * 0.5;
    return scoreB - scoreA;
  });
  const uniqueRecs = recommendedPool.filter((p) => !seenIds.has(p.id));
  const recommended = pickDiverseByCategory(uniqueRecs.length >= limit ? uniqueRecs : recommendedPool, limit);

  return { bestSellers, specialOffers, newArrivals, recommended };
}
