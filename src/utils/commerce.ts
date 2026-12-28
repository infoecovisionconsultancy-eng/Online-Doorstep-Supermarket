import type {
  DeliveryZone,
  OperatingExpense,
  Order,
  PermissionKey,
  Promotion,
  StaffRole,
} from '../shared/types';

export const DEFAULT_TAX_RATE = 0.16; // Kenya VAT 16% (inclusive display helper)

export function formatKES(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `KSh ${Math.round(safe).toLocaleString('en-KE')}`;
}

export function normalizeKenyanPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (/^0[17]\d{8}$/.test(digits)) {
    return `+254${digits.slice(1)}`;
  }
  if (/^254[17]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^[17]\d{8}$/.test(digits)) {
    return `+254${digits}`;
  }
  return null;
}

export interface PromoValidationResult {
  valid: boolean;
  reason?: string;
  discountAmount: number;
  freeDelivery: boolean;
}

export function validatePromoCode(
  promo: Promotion | null | undefined,
  subtotal: number,
  nowIso: string = new Date().toISOString()
): PromoValidationResult {
  if (!promo) {
    return { valid: false, reason: 'Promotion code not found.', discountAmount: 0, freeDelivery: false };
  }
  if (!promo.active) {
    return { valid: false, reason: 'This promotion is currently inactive.', discountAmount: 0, freeDelivery: false };
  }
  const now = new Date(nowIso).getTime();
  if (new Date(promo.startsAt).getTime() > now) {
    return { valid: false, reason: 'This promotion has not started yet.', discountAmount: 0, freeDelivery: false };
  }
  if (new Date(promo.expiresAt).getTime() < now) {
    return { valid: false, reason: 'This promotion has expired.', discountAmount: 0, freeDelivery: false };
  }
  if (promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
    return { valid: false, reason: 'This promotion has reached its usage limit.', discountAmount: 0, freeDelivery: false };
  }
  if (subtotal < promo.minSpend) {
    return {
      valid: false,
      reason: `Minimum spend of ${formatKES(promo.minSpend)} required.`,
      discountAmount: 0,
      freeDelivery: false,
    };
  }
  if (promo.type === 'free_delivery') {
    return { valid: true, discountAmount: 0, freeDelivery: true };
  }
  if (promo.type === 'percentage') {
    const raw = (subtotal * promo.value) / 100;
    return {
      valid: true,
      discountAmount: Math.min(subtotal, Math.round(raw)),
      freeDelivery: false,
    };
  }
  return {
    valid: true,
    discountAmount: Math.min(subtotal, Math.round(promo.value)),
    freeDelivery: false,
  };
}

export function calculateDeliveryFee(
  zone: DeliveryZone | null | undefined,
  subtotalAfterDiscount: number,
  promoFreeDelivery: boolean = false
): number {
  if (!zone) return 0;
  if (promoFreeDelivery) return 0;
  if (zone.freeDeliveryThreshold > 0 && subtotalAfterDiscount >= zone.freeDeliveryThreshold) {
    return 0;
  }
  return Math.max(0, Math.round(zone.fee));
}

export interface CartTotalsInput {
  items: Array<{ unitPrice: number; quantity: number }>;
  promo?: Promotion | null;
  zone?: DeliveryZone | null;
  taxRate?: number;
  nowIso?: string;
}

export interface CartTotalsResult {
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  promoError?: string;
}

export function calculateCartTotals(input: CartTotalsInput): CartTotalsResult {
  const subtotal = Math.round(
    input.items.reduce((sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.quantity), 0)
  );
  const promoResult = input.promo
    ? validatePromoCode(input.promo, subtotal, input.nowIso)
    : { valid: false, discountAmount: 0, freeDelivery: false };

  const discountAmount = promoResult.valid ? promoResult.discountAmount : 0;
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const deliveryFee = calculateDeliveryFee(input.zone, taxableBase, promoResult.freeDelivery);
  const taxRate = input.taxRate ?? DEFAULT_TAX_RATE;
  // VAT-inclusive calculation displayed transparently for Kenya retail pricing
  const taxAmount = Math.round((taxableBase * taxRate) / (1 + taxRate));
  const totalAmount = Math.max(0, taxableBase + deliveryFee);

  return {
    subtotal,
    discountAmount,
    deliveryFee,
    taxAmount,
    totalAmount,
    promoError: input.promo && !promoResult.valid ? promoResult.reason : undefined,
  };
}

export interface FinancialSummary {
  grossSalesRevenue: number;
  totalDiscounts: number;
  netSalesRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  refunds: number;
  netOperatingProfit: number;
  orderCount: number;
  averageOrderValue: number;
  grossMarginPct: number;
}

export function calculateFinancialSummary(
  orders: Order[],
  expenses: OperatingExpense[]
): FinancialSummary {
  const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
  const refundedOrders = orders.filter(
    (o) => o.orderStatus === 'Refunded' || o.orderStatus === 'Returned'
  );
  const fulfilledOrValid = activeOrders.filter(
    (o) => o.orderStatus !== 'Refunded' && o.orderStatus !== 'Returned'
  );

  const grossSalesRevenue = Math.round(fulfilledOrValid.reduce((s, o) => s + o.subtotal, 0));
  const totalDiscounts = Math.round(fulfilledOrValid.reduce((s, o) => s + o.discountAmount, 0));
  const netSalesRevenue = Math.max(0, grossSalesRevenue - totalDiscounts);
  const costOfGoodsSold = Math.round(fulfilledOrValid.reduce((s, o) => s + o.costOfGoodsSold, 0));
  const refunds = Math.round(refundedOrders.reduce((s, o) => s + o.totalAmount, 0));
  const grossProfit = netSalesRevenue - costOfGoodsSold;
  const operatingExpenses = Math.round(expenses.reduce((s, e) => s + e.amount, 0));
  const netOperatingProfit = grossProfit - operatingExpenses;
  const orderCount = fulfilledOrValid.length;
  const averageOrderValue = orderCount > 0 ? Math.round(netSalesRevenue / orderCount) : 0;
  const grossMarginPct =
    netSalesRevenue > 0 ? Math.round((grossProfit / netSalesRevenue) * 1000) / 10 : 0;

  return {
    grossSalesRevenue,
    totalDiscounts,
    netSalesRevenue,
    costOfGoodsSold,
    grossProfit,
    operatingExpenses,
    refunds,
    netOperatingProfit,
    orderCount,
    averageOrderValue,
    grossMarginPct,
  };
}

export function generateSku(categorySlug: string, sequence: number): string {
  const prefix = categorySlug
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  return `ODS-${prefix}-${String(sequence).padStart(4, '0')}`;
}

export function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.ceil(words / 220));
}

export function stripHtmlToReadableText(rawHtml: string): string {
  if (!rawHtml) return '';
  return rawHtml
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function classifyEmailDigest(params: {
  subject: string;
  senderEmail: string;
  snippet: string;
  hasListUnsubscribe: boolean;
}): 'newsletter' | 'order' | 'general' {
  const hay = `${params.subject} ${params.senderEmail} ${params.snippet}`.toLowerCase();
  if (
    /\b(order|receipt|invoice|delivery|shipped|dispatched|m-pesa|mpesa|payment|confirmation|tracking)\b/.test(
      hay
    )
  ) {
    return 'order';
  }
  if (
    params.hasListUnsubscribe ||
    /\b(digest|newsletter|weekly|edition|issue\s*#?\d+|briefing|dispatch|roundup|substack|morning|curated)\b/.test(
      hay
    )
  ) {
    return 'newsletter';
  }
  return 'general';
}

const ROLE_PERMISSIONS: Record<StaffRole, PermissionKey[]> = {
  'Super Administrator': ['admin.all'],
  'Store Owner': [
    'admin.all',
    'products.manage',
    'products.view_cost',
    'inventory.manage',
    'pos.sell',
    'orders.manage',
    'delivery.manage',
    'payments.verify',
    'finance.view',
    'staff.manage',
    'promotions.manage',
    'support.manage',
  ],
  'General Manager': [
    'products.manage',
    'products.view_cost',
    'inventory.manage',
    'pos.sell',
    'orders.manage',
    'delivery.manage',
    'payments.verify',
    'finance.view',
    'promotions.manage',
    'support.manage',
  ],
  'Inventory Manager': ['products.manage', 'inventory.manage', 'orders.manage'],
  Cashier: ['pos.sell', 'orders.manage'],
  'Sales Attendant': ['pos.sell'],
  'Warehouse Staff': ['inventory.manage', 'orders.manage'],
  'Delivery Manager': ['delivery.manage', 'orders.manage'],
  'Delivery Rider': ['delivery.assigned'],
  'Customer Support Agent': ['support.manage', 'orders.manage'],
  Accountant: ['finance.view', 'payments.verify', 'products.view_cost'],
};

export function hasPermission(role: StaffRole, permission: PermissionKey): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes('admin.all') || perms.includes(permission);
}

export interface SalesPersonMetrics {
  totalSalesAmount: number;
  posSalesAmount: number;
  ordersHandled: number;
  posTransactions: number;
  itemsSold: number;
  averageBasket: number;
  pendingPrepCount: number;
}

export function calculateSalesPersonMetrics(orders: Order[]): SalesPersonMetrics {
  const valid = orders.filter(
    (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded' && o.orderStatus !== 'Returned'
  );
  const posOrders = valid.filter((o) => o.source === 'pos');
  const totalSalesAmount = Math.round(valid.reduce((s, o) => s + o.totalAmount, 0));
  const posSalesAmount = Math.round(posOrders.reduce((s, o) => s + o.totalAmount, 0));
  const itemsSold = valid.reduce(
    (s, o) => s + o.items.reduce((sum, item) => sum + item.quantity, 0),
    0
  );
  const averageBasket = valid.length > 0 ? Math.round(totalSalesAmount / valid.length) : 0;
  const pendingPrepCount = orders.filter((o) =>
    ['Pending', 'Confirmed', 'Payment processing', 'Paid', 'Preparing', 'Packed'].includes(
      o.orderStatus
    )
  ).length;

  return {
    totalSalesAmount,
    posSalesAmount,
    ordersHandled: valid.length,
    posTransactions: posOrders.length,
    itemsSold,
    averageBasket,
    pendingPrepCount,
  };
}

export function normalizeBarcode(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!/^[A-Za-z0-9-]{4,32}$/.test(cleaned)) return '';
  return cleaned.toUpperCase();
}

export function isValidImageUrlOrDataUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return false;
  if (val.startsWith('/src/') || val.startsWith('/assets/') || val.startsWith('/api/media/')) return true;
  if (/^https?:\/\/[^\s]+$/i.test(val)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val.length <= 4_500_000;
  }
  return false;
}

export interface BankAccountValidationResult {
  valid: boolean;
  error?: string;
  sanitized?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchName: string;
    paybillOrTill: string;
    swiftCode: string;
    currency: string;
    instructions: string;
  };
}

export function validateBankAccountInput(input: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName?: string;
  paybillOrTill?: string;
  swiftCode?: string;
  currency?: string;
  instructions?: string;
}): BankAccountValidationResult {
  const bankName = String(input.bankName || '').trim();
  const accountName = String(input.accountName || '').trim();
  const accountNumber = String(input.accountNumber || '').trim().replace(/\s+/g, ' ');
  const branchName = String(input.branchName || '').trim();
  const paybillOrTill = String(input.paybillOrTill || '').trim();
  const swiftCode = String(input.swiftCode || '').trim().toUpperCase();
  const currency = String(input.currency || 'KES').trim().toUpperCase() || 'KES';
  const instructions = String(input.instructions || '').trim();

  if (bankName.length < 2) {
    return { valid: false, error: 'Enter a valid bank name (e.g. KCB Bank, Equity Bank).' };
  }
  if (accountName.length < 2) {
    return { valid: false, error: 'Enter the account holder name.' };
  }
  const acctDigits = accountNumber.replace(/[^A-Za-z0-9]/g, '');
  if (acctDigits.length < 6 || acctDigits.length > 34) {
    return { valid: false, error: 'Enter a valid bank account number (6–34 characters).' };
  }
  if (currency.length < 3 || currency.length > 5) {
    return { valid: false, error: 'Enter a valid currency code (e.g. KES, USD).' };
  }

  return {
    valid: true,
    sanitized: {
      bankName,
      accountName,
      accountNumber,
      branchName,
      paybillOrTill,
      swiftCode,
      currency,
      instructions,
    },
  };
}


