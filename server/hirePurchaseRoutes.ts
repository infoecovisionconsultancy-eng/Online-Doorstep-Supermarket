import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { z } from 'zod';
import type {
  HirePurchasePayment,
  HirePurchasePlan,
  HirePurchaseReceipt,
  HirePurchaseTermMonths,
  PaymentMethod,
} from '../src/shared/types';
import { normalizeKenyanPhone } from '../src/utils/commerce';
import {
  applyVerifiedTotalToSchedule,
  calculateHirePurchaseQuote,
  findDueOrOverdueInstalments,
  HP_ALLOWED_TERMS,
  HP_MARKUP_BY_TERM,
  HP_MIN_DEPOSIT_RATE,
  HP_MIN_ITEM_PRICE_KES,
  isHirePurchaseEligible,
} from '../src/utils/hirePurchase';
import { maskEmail, maskPhone } from '../src/utils/security';
import { addAuditLog, getStore, persistStore, toPublicProduct } from './store';
import {
  sendHirePurchaseQuoteEmail,
  sendHirePurchaseReceiptEmail,
  sendHirePurchaseReminderEmail,
} from './hirePurchaseEmail';

function nextQuoteNumber(): string {
  const store = getStore();
  const year = new Date().getFullYear();
  let maxSeq = 1002;
  for (const p of store.hirePurchasePlans) {
    const m = /HPQ-\d{4}-(\d+)/.exec(p.quoteNumber);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
  }
  return `HPQ-${year}-${maxSeq + 1}`;
}

function nextReceiptNumber(): string {
  const store = getStore();
  const year = new Date().getFullYear();
  let maxSeq = 5003;
  for (const p of store.hirePurchasePlans) {
    for (const r of p.receipts) {
      const m = /HPR-\d{4}-(\d+)/.exec(r.receiptNumber);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
  }
  return `HPR-${year}-${maxSeq + 1}`;
}

function refreshPlanScheduleState(plan: HirePurchasePlan): void {
  if (plan.status === 'Cancelled' || plan.status === 'Released') return;
  const totalVerified = plan.payments
    .filter((p) => p.status === 'Verified')
    .reduce((sum, p) => sum + p.amount, 0);
  const applied = applyVerifiedTotalToSchedule({
    totalHirePurchasePrice: plan.totalHirePurchasePrice,
    depositAmount: plan.depositAmount,
    totalPaid: totalVerified,
    schedule: plan.schedule,
  });
  plan.totalPaid = Math.min(plan.totalHirePurchasePrice, totalVerified);
  plan.remainingBalance = applied.remainingBalance;
  plan.schedule = applied.updatedSchedule;
  plan.nextDueDate = applied.nextDueDate;
  plan.hasOverdue = applied.hasOverdue;

  if (applied.isCleared) {
    plan.status = 'Cleared';
    if (!plan.clearedAt) plan.clearedAt = new Date().toISOString();
  } else if (plan.totalPaid >= plan.depositAmount && plan.status === 'Quoted') {
    plan.status = 'Active';
  }
}

function maskPlanForPublic(plan: HirePurchasePlan) {
  return {
    ...plan,
    customerEmail: maskEmail(plan.customerEmail),
    customerPhone: maskPhone(plan.customerPhone),
    deliveryAddress: plan.deliveryAddress ? 'Saved (verified)' : null,
    receipts: plan.receipts.map((r) => ({
      ...r,
      customerEmail: maskEmail(r.customerEmail),
      customerPhone: maskPhone(r.customerPhone),
    })),
    emailLogs: plan.emailLogs.map((l) => ({
      ...l,
      recipientEmail: maskEmail(l.recipientEmail),
    })),
  };
}

/**
 * Atomically marks a payment as verified and generates its immutable unique receipt ONCE.
 */
async function finalizeVerifiedPaymentAndReceipt(
  plan: HirePurchasePlan,
  payment: HirePurchasePayment,
  verifierName: string
): Promise<HirePurchaseReceipt> {
  // Idempotent guard: never emit two receipts for the same paymentId
  const existing = plan.receipts.find((r) => r.paymentId === payment.id);
  if (existing) return existing;

  const priorVerified = plan.payments
    .filter((p) => p.status === 'Verified' && p.id !== payment.id)
    .reduce((sum, p) => sum + p.amount, 0);

  const balanceBefore = Math.max(0, plan.totalHirePurchasePrice - priorVerified);
  const effectiveAmount = Math.min(balanceBefore, payment.amount);
  const balanceAfter = Math.max(0, balanceBefore - effectiveAmount);

  payment.amount = effectiveAmount;
  payment.balanceBefore = balanceBefore;
  payment.balanceAfter = balanceAfter;
  payment.status = 'Verified';
  payment.verifiedBy = verifierName;
  payment.verifiedAt = new Date().toISOString();

  if (balanceAfter === 0) {
    payment.type = 'final_clearance';
  } else if (priorVerified < plan.depositAmount) {
    payment.type = 'deposit';
  } else {
    payment.type = 'instalment';
  }

  refreshPlanScheduleState(plan);
  plan.updatedAt = new Date().toISOString();

  const receipt: HirePurchaseReceipt = {
    receiptNumber: payment.receiptNumber,
    planId: plan.id,
    quoteNumber: plan.quoteNumber,
    paymentId: payment.id,
    paymentType: payment.type,
    customerName: plan.customerName,
    customerEmail: plan.customerEmail,
    customerPhone: plan.customerPhone,
    itemsSummary: plan.items.map((i) => `${i.quantity}x ${i.name}`).join(', '),
    termMonths: plan.termMonths,
    method: payment.method,
    reference: payment.reference,
    amountPaid: payment.amount,
    balanceBefore: payment.balanceBefore,
    balanceAfter: payment.balanceAfter,
    totalHirePurchasePrice: plan.totalHirePurchasePrice,
    totalPaidToDate: plan.totalPaid,
    isFullyCleared: plan.remainingBalance === 0,
    nextDueDate: plan.nextDueDate,
    releasePolicy: plan.releasePolicy,
    issuedAt: payment.verifiedAt,
  };

  plan.receipts.unshift(receipt);

  const emailLog = await sendHirePurchaseReceiptEmail(plan, receipt);
  plan.emailLogs.unshift(emailLog);
  return receipt;
}

const createQuoteSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required.').max(120),
  customerEmail: z.string().trim().email('Valid email address is required.').max(160),
  customerPhone: z.string().trim().min(9, 'Valid Kenyan phone number is required.').max(25),
  termMonths: z.union([z.literal(4), z.literal(5)]),
  requestedDepositAmount: z.number().finite().positive().optional(),
  fulfillment: z.enum(['pickup', 'delivery']),
  zoneId: z.string().trim().optional(),
  branchId: z.string().trim().optional(),
  deliveryAddress: z.string().trim().max(260).optional(),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, 'Select at least one eligible item.'),
});

const submitCustomerPaymentSchema = z.object({
  email: z.string().trim().email().optional(),
  amount: z.number().finite().positive().max(2_000_000),
  method: z.enum(['mpesa', 'bank_transfer']),
  reference: z.string().trim().min(4, 'Enter the payment confirmation code or reference.').max(64),
  note: z.string().trim().max(240).optional(),
});

const adminRecordPaymentSchema = z.object({
  amount: z.number().finite().positive().max(2_000_000),
  method: z.enum(['mpesa', 'bank_transfer', 'cod', 'card']),
  reference: z.string().trim().min(3, 'Payment reference is required.').max(64),
  note: z.string().trim().max(240).optional(),
});

export async function runHirePurchaseDueAlerts(
  actorName: string,
  actorRole: string
): Promise<{ checked: number; remindersSent: number; overdueSent: number }> {
  const store = getStore();
  let remindersSent = 0;
  let overdueSent = 0;
  const nowIso = new Date().toISOString();

  for (const plan of store.hirePurchasePlans) {
    if (plan.status !== 'Active') continue;
    refreshPlanScheduleState(plan);
    const candidates = findDueOrOverdueInstalments(plan.schedule, nowIso, 3);
    for (const c of candidates) {
      const log = await sendHirePurchaseReminderEmail(plan, c.instalment, c.kind);
      plan.emailLogs.unshift(log);
      const targetRow = plan.schedule.find((r) => r.instalmentNumber === c.instalment.instalmentNumber);
      if (targetRow) {
        if (c.kind === 'overdue_alert') {
          targetRow.overdueNoticeSentAt = nowIso;
          overdueSent += 1;
        } else {
          targetRow.reminderSentAt = nowIso;
          remindersSent += 1;
        }
      }
      plan.updatedAt = nowIso;
    }
  }

  if (remindersSent > 0 || overdueSent > 0) {
    addAuditLog(
      actorName,
      actorRole,
      'HP_ALERTS_DISPATCHED',
      'Lipa Mdogo Mdogo',
      `Sent ${remindersSent} due reminder(s) and ${overdueSent} overdue alert(s).`
    );
    persistStore();
  }

  return {
    checked: store.hirePurchasePlans.filter((p) => p.status === 'Active').length,
    remindersSent,
    overdueSent,
  };
}

export function registerHirePurchaseRoutes(
  app: Express,
  opts: {
    getActor: (req: Request) => { name: string; role: string };
    rateLimit: (req: Request, res: Response, next: () => void) => void;
  }
): void {
  // ---------- PUBLIC HIRE PURCHASE CATALOG ----------
  app.get('/api/hire-purchase/catalog', (_req, res) => {
    const store = getStore();
    const eligibleProducts = store.products
      .filter((p) => isHirePurchaseEligible(p))
      .map((p) => {
        const pub = toPublicProduct(p);
        const cashPrice = Math.round(pub.discountedPrice ?? pub.sellingPrice);
        const q4 = calculateHirePurchaseQuote({ items: [{ product: pub, quantity: 1 }], termMonths: 4 });
        const q5 = calculateHirePurchaseQuote({ items: [{ product: pub, quantity: 1 }], termMonths: 5 });
        return {
          ...pub,
          cashPrice,
          hirePurchase: {
            plan4: {
              total: q4.totalHirePurchasePrice,
              deposit: q4.depositAmount,
              monthly: q4.monthlyInstalmentAmount,
              markupRatePct: Math.round(HP_MARKUP_BY_TERM[4] * 100),
            },
            plan5: {
              total: q5.totalHirePurchasePrice,
              deposit: q5.depositAmount,
              monthly: q5.monthlyInstalmentAmount,
              markupRatePct: Math.round(HP_MARKUP_BY_TERM[5] * 100),
            },
          },
        };
      });

    res.json({
      rules: {
        minItemPriceKES: HP_MIN_ITEM_PRICE_KES,
        allowedTerms: HP_ALLOWED_TERMS,
        minDepositRatePct: Math.round(HP_MIN_DEPOSIT_RATE * 100),
        markupByTermPct: {
          4: Math.round(HP_MARKUP_BY_TERM[4] * 100),
          5: Math.round(HP_MARKUP_BY_TERM[5] * 100),
        },
        excludesFoodStuff: true,
        releaseRule:
          'Items are reserved after confirmed first deposit and released for pickup or delivery strictly after 100% of the balance is cleared.',
      },
      products: eligibleProducts,
      branches: store.branches.filter((b) => b.active),
      zones: store.zones.filter((z) => z.active),
      bankAccounts: store.bankAccounts.filter((b) => b.active),
    });
  });

  // ---------- CREATE CUSTOMER HIRE PURCHASE QUOTE ----------
  app.post('/api/hire-purchase/quotes', opts.rateLimit, async (req, res) => {
    const parsed = createQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quote request.' });
      return;
    }
    const data = parsed.data;
    const phone = normalizeKenyanPhone(data.customerPhone);
    if (!phone) {
      res.status(400).json({ error: 'Enter a valid Kenyan phone number (07XX, 01XX, or +254...).' });
      return;
    }

    const store = getStore();
    const resolvedItems: Array<{ product: ReturnType<typeof toPublicProduct>; quantity: number }> = [];
    for (const line of data.items) {
      const prod = store.products.find((p) => p.id === line.productId && p.status !== 'draft');
      if (!prod) {
        res.status(404).json({ error: 'One of the selected products could not be found.' });
        return;
      }
      if (!isHirePurchaseEligible(prod)) {
        res.status(400).json({
          error: `"${prod.name}" is excluded from Lipa Mdogo Mdogo. Only expensive non-food items (KSh ${HP_MIN_ITEM_PRICE_KES.toLocaleString('en-KE')}+) qualify.`,
        });
        return;
      }
      resolvedItems.push({ product: toPublicProduct(prod), quantity: line.quantity });
    }

    const zone = data.zoneId ? store.zones.find((z) => z.id === data.zoneId && z.active) : null;
    const branch =
      (data.branchId ? store.branches.find((b) => b.id === data.branchId && b.active) : null) ??
      (zone ? store.branches.find((b) => b.id === zone.branchId && b.active) : null) ??
      store.branches[0];

    const deliveryFee = data.fulfillment === 'delivery' && zone ? zone.fee : 0;
    const startIso = new Date().toISOString();

    let calc;
    try {
      calc = calculateHirePurchaseQuote({
        items: resolvedItems,
        termMonths: data.termMonths as HirePurchaseTermMonths,
        requestedDepositAmount: data.requestedDepositAmount,
        deliveryFee,
        startDateIso: startIso,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid Lipa Mdogo Mdogo terms.' });
      return;
    }

    const quoteNumber = nextQuoteNumber();
    const plan: HirePurchasePlan = {
      id: `hp-${crypto.randomBytes(6).toString('hex')}`,
      quoteNumber,
      customerId: req.session?.kind === 'customer' ? req.session.userId : null,
      customerName: data.customerName,
      customerEmail: data.customerEmail.toLowerCase(),
      customerPhone: phone,
      items: calc.items,
      termMonths: calc.termMonths,
      markupRate: calc.markupRate,
      cashSubtotal: calc.cashSubtotal,
      markupAmount: calc.markupAmount,
      deliveryFee: calc.deliveryFee,
      totalHirePurchasePrice: calc.totalHirePurchasePrice,
      depositRate: calc.depositRate,
      depositAmount: calc.depositAmount,
      balanceAfterDeposit: calc.balanceAfterDeposit,
      monthlyInstalmentAmount: calc.monthlyInstalmentAmount,
      totalPaid: 0,
      remainingBalance: calc.totalHirePurchasePrice,
      fulfillment: data.fulfillment,
      zoneId: zone?.id ?? null,
      zoneName: zone?.name ?? null,
      branchId: branch?.id ?? 'br-nbo-kil',
      branchName: branch?.name ?? 'Nairobi Kilimani Flagship',
      deliveryAddress: data.fulfillment === 'delivery' ? (data.deliveryAddress || null) : null,
      releasePolicy: calc.releasePolicy,
      status: 'Quoted',
      hasOverdue: false,
      nextDueDate: calc.schedule[0]?.dueDate ?? null,
      quoteExpiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
      schedule: calc.schedule,
      payments: [],
      receipts: [],
      emailLogs: [],
      notes: data.notes,
      createdAt: startIso,
      updatedAt: startIso,
      isDemoData: false,
    };

    const emailLog = await sendHirePurchaseQuoteEmail(plan);
    plan.emailLogs.unshift(emailLog);

    store.hirePurchasePlans.unshift(plan);
    addAuditLog(
      data.customerName,
      req.session?.role ?? 'customer',
      'HP_QUOTE_CREATED',
      quoteNumber,
      `${plan.termMonths}-month Lipa Mdogo Mdogo quote (${plan.items.length} item line(s), total KSh ${plan.totalHirePurchasePrice}).`
    );
    persistStore();

    res.status(201).json({
      plan,
      emailDeliveryMode: emailLog.deliveryMode,
      bankAccounts: store.bankAccounts.filter((b) => b.active),
    });
  });

  // ---------- CUSTOMER'S OWN HIRE PURCHASE PLANS ----------
  app.get('/api/hire-purchase/my', (req, res) => {
    if (!req.session || req.session.kind !== 'customer') {
      res.status(401).json({ error: 'Please sign in as a customer to view your Lipa Mdogo Mdogo plans.' });
      return;
    }
    const store = getStore();
    const emailLower = req.session.email.toLowerCase();
    const mine = store.hirePurchasePlans.filter(
      (p) => p.customerId === req.session!.userId || p.customerEmail.toLowerCase() === emailLower
    );
    for (const p of mine) refreshPlanScheduleState(p);
    res.json({ plans: mine });
  });

  // ---------- LOOKUP QUOTE BY NUMBER (owner/staff sees full, guest sees masked) ----------
  app.get('/api/hire-purchase/lookup/:quoteNumber', (req, res) => {
    const qn = String(req.params.quoteNumber || '').trim().toUpperCase();
    const emailQuery = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.quoteNumber.toUpperCase() === qn);
    if (!plan) {
      res.status(404).json({ error: `Lipa Mdogo Mdogo quote "${qn}" was not found.` });
      return;
    }
    refreshPlanScheduleState(plan);

    const isOwner =
      (req.session?.kind === 'customer' &&
        (plan.customerId === req.session.userId || plan.customerEmail.toLowerCase() === req.session.email.toLowerCase())) ||
      (emailQuery && plan.customerEmail.toLowerCase() === emailQuery);
    const isStaff = req.session?.kind === 'staff';

    res.json({
      plan: isOwner || isStaff ? plan : maskPlanForPublic(plan),
      verifiedOwner: Boolean(isOwner || isStaff),
      bankAccounts: store.bankAccounts.filter((b) => b.active),
    });
  });

  // ---------- CUSTOMER SUBMITS PAYMENT REFERENCE (PENDING ADMIN VERIFICATION) ----------
  app.post('/api/hire-purchase/quotes/:quoteNumber/submit-payment', opts.rateLimit, (req, res) => {
    const parsed = submitCustomerPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment submission.' });
      return;
    }
    const qn = String(req.params.quoteNumber || '').trim().toUpperCase();
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.quoteNumber.toUpperCase() === qn);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo quote not found.' });
      return;
    }
    if (plan.status === 'Cancelled' || plan.status === 'Released') {
      res.status(400).json({ error: `Cannot submit payment for a ${plan.status.toLowerCase()} plan.` });
      return;
    }
    refreshPlanScheduleState(plan);
    if (plan.remainingBalance <= 0) {
      res.status(400).json({ error: 'This Lipa Mdogo Mdogo plan is already fully cleared.' });
      return;
    }

    const emailMatch =
      (req.session?.kind === 'customer' &&
        (plan.customerId === req.session.userId || plan.customerEmail.toLowerCase() === req.session.email.toLowerCase())) ||
      (parsed.data.email && plan.customerEmail.toLowerCase() === parsed.data.email.toLowerCase());
    if (!emailMatch) {
      res.status(403).json({ error: 'Enter the email address used on this quote to submit a payment reference.' });
      return;
    }

    const amount = Math.min(plan.remainingBalance, Math.round(parsed.data.amount));
    const paymentType: HirePurchasePayment['type'] =
      amount >= plan.remainingBalance
        ? 'final_clearance'
        : plan.totalPaid < plan.depositAmount
          ? 'deposit'
          : 'instalment';

    const payment: HirePurchasePayment = {
      id: `hpp-${crypto.randomBytes(6).toString('hex')}`,
      receiptNumber: nextReceiptNumber(),
      planId: plan.id,
      quoteNumber: plan.quoteNumber,
      type: paymentType,
      method: parsed.data.method as PaymentMethod,
      amount,
      balanceBefore: plan.remainingBalance,
      balanceAfter: Math.max(0, plan.remainingBalance - amount),
      reference: parsed.data.reference.trim().toUpperCase(),
      status: 'Pending',
      note: parsed.data.note || 'Submitted by customer — awaiting verification & automated receipt.',
      recordedBy: plan.customerName,
      verifiedBy: null,
      createdAt: new Date().toISOString(),
      verifiedAt: null,
    };

    plan.payments.unshift(payment);
    plan.updatedAt = new Date().toISOString();
    addAuditLog(
      plan.customerName,
      'customer',
      'HP_PAYMENT_SUBMITTED',
      plan.quoteNumber,
      `Submitted ${payment.method} ref ${payment.reference} for KSh ${payment.amount}.`
    );
    persistStore();

    res.status(201).json({
      payment,
      plan,
      message:
        'Payment reference submitted for verification. Once verified, your official receipt and updated balance will be emailed automatically.',
    });
  });

  // ---------- ADMIN HIRE PURCHASE ROUTES (guarded by app.use('/api/admin', ...)) ----------
  app.get('/api/admin/hire-purchase', (_req, res) => {
    const store = getStore();
    for (const p of store.hirePurchasePlans) refreshPlanScheduleState(p);
    const plans = store.hirePurchasePlans;
    const summary = {
      totalPlans: plans.length,
      quotedCount: plans.filter((p) => p.status === 'Quoted').length,
      activeCount: plans.filter((p) => p.status === 'Active').length,
      overdueCount: plans.filter((p) => p.status === 'Active' && p.hasOverdue).length,
      clearedReadyCount: plans.filter((p) => p.status === 'Cleared').length,
      releasedCount: plans.filter((p) => p.status === 'Released').length,
      pendingVerifications: plans.reduce(
        (sum, p) => sum + p.payments.filter((pay) => pay.status === 'Pending').length,
        0
      ),
      totalCollectedKES: plans.reduce((sum, p) => sum + p.totalPaid, 0),
      totalOutstandingKES: plans
        .filter((p) => p.status === 'Active' || p.status === 'Quoted')
        .reduce((sum, p) => sum + p.remainingBalance, 0),
    };
    res.json({ plans, summary });
  });

  app.post('/api/admin/hire-purchase/:id/payments', async (req, res) => {
    const parsed = adminRecordPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment payload.' });
      return;
    }
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo plan not found.' });
      return;
    }
    if (plan.status === 'Cancelled' || plan.status === 'Released') {
      res.status(400).json({ error: `Cannot record payments on a ${plan.status.toLowerCase()} plan.` });
      return;
    }
    refreshPlanScheduleState(plan);
    if (plan.remainingBalance <= 0) {
      res.status(400).json({ error: 'This plan is already fully cleared (KSh 0 remaining).' });
      return;
    }

    const actor = opts.getActor(req);
    const amount = Math.round(parsed.data.amount);
    if (amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than zero.' });
      return;
    }
    if (amount > plan.remainingBalance) {
      res.status(400).json({
        error: `Amount exceeds remaining balance of KSh ${plan.remainingBalance.toLocaleString('en-KE')}.`,
      });
      return;
    }

    const payment: HirePurchasePayment = {
      id: `hpp-${crypto.randomBytes(6).toString('hex')}`,
      receiptNumber: nextReceiptNumber(),
      planId: plan.id,
      quoteNumber: plan.quoteNumber,
      type:
        amount === plan.remainingBalance
          ? 'final_clearance'
          : plan.totalPaid < plan.depositAmount
            ? 'deposit'
            : 'instalment',
      method: parsed.data.method as PaymentMethod,
      amount,
      balanceBefore: plan.remainingBalance,
      balanceAfter: Math.max(0, plan.remainingBalance - amount),
      reference: parsed.data.reference.trim().toUpperCase(),
      status: 'Pending',
      note: parsed.data.note,
      recordedBy: actor.name,
      verifiedBy: null,
      createdAt: new Date().toISOString(),
      verifiedAt: null,
    };
    plan.payments.unshift(payment);

    const receipt = await finalizeVerifiedPaymentAndReceipt(plan, payment, actor.name);
    addAuditLog(
      actor.name,
      actor.role,
      'HP_PAYMENT_VERIFIED',
      receipt.receiptNumber,
      `${plan.quoteNumber}: KSh ${payment.amount} (${payment.type}), remaining KSh ${plan.remainingBalance}.`
    );
    persistStore();
    res.status(201).json({ plan, payment, receipt });
  });

  app.post('/api/admin/hire-purchase/:id/payments/:paymentId/verify', async (req, res) => {
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo plan not found.' });
      return;
    }
    const payment = plan.payments.find((p) => p.id === req.params.paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    if (payment.status === 'Verified') {
      const existingReceipt = plan.receipts.find((r) => r.paymentId === payment.id);
      res.json({ plan, payment, receipt: existingReceipt, alreadyVerified: true });
      return;
    }
    const actor = opts.getActor(req);
    const receipt = await finalizeVerifiedPaymentAndReceipt(plan, payment, actor.name);
    addAuditLog(
      actor.name,
      actor.role,
      'HP_PAYMENT_VERIFIED',
      receipt.receiptNumber,
      `Verified customer submission ${payment.reference} on ${plan.quoteNumber}: KSh ${payment.amount}.`
    );
    persistStore();
    res.json({ plan, payment, receipt });
  });

  app.post('/api/admin/hire-purchase/:id/send-reminder', async (req, res) => {
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo plan not found.' });
      return;
    }
    if (plan.remainingBalance <= 0) {
      res.status(400).json({ error: 'No reminder needed — this plan is already fully cleared.' });
      return;
    }
    refreshPlanScheduleState(plan);
    const nextUnpaid = plan.schedule.find((r) => r.amountPaid < r.amountDue);
    if (!nextUnpaid) {
      res.status(400).json({ error: 'No unpaid instalments found on this schedule.' });
      return;
    }
    const isOverdue = nextUnpaid.status === 'Overdue' || new Date(nextUnpaid.dueDate).getTime() < Date.now();
    const kind = isOverdue ? 'overdue_alert' : 'due_reminder';
    const emailLog = await sendHirePurchaseReminderEmail(plan, nextUnpaid, kind);
    plan.emailLogs.unshift(emailLog);
    const nowIso = new Date().toISOString();
    if (isOverdue) nextUnpaid.overdueNoticeSentAt = nowIso;
    else nextUnpaid.reminderSentAt = nowIso;
    plan.updatedAt = nowIso;

    const actor = opts.getActor(req);
    addAuditLog(
      actor.name,
      actor.role,
      isOverdue ? 'HP_OVERDUE_ALERT_SENT' : 'HP_REMINDER_SENT',
      plan.quoteNumber,
      `Sent ${kind} to ${maskEmail(plan.customerEmail)} for Month ${nextUnpaid.instalmentNumber}.`
    );
    persistStore();
    res.json({ plan, emailLog });
  });

  app.post('/api/admin/hire-purchase/run-alerts', async (req, res) => {
    const actor = opts.getActor(req);
    const result = await runHirePurchaseDueAlerts(actor.name, actor.role);
    res.json(result);
  });

  app.post('/api/admin/hire-purchase/:id/release', (req, res) => {
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo plan not found.' });
      return;
    }
    refreshPlanScheduleState(plan);
    if (plan.remainingBalance > 0) {
      res.status(400).json({
        error: `Cannot release item(s) yet. Remaining balance is KSh ${plan.remainingBalance.toLocaleString('en-KE')}. Full clearance is required before pickup or delivery.`,
      });
      return;
    }
    if (plan.status === 'Released') {
      res.json({ plan, alreadyReleased: true });
      return;
    }
    const actor = opts.getActor(req);
    plan.status = 'Released';
    plan.releasedAt = new Date().toISOString();
    plan.releasedBy = actor.name;
    plan.updatedAt = plan.releasedAt;
    addAuditLog(
      actor.name,
      actor.role,
      'HP_ITEM_RELEASED',
      plan.quoteNumber,
      `Cleared item(s) released for ${plan.fulfillment} after 100% balance clearance.`
    );
    persistStore();
    res.json({ plan });
  });

  app.post('/api/admin/hire-purchase/:id/cancel', (req, res) => {
    const store = getStore();
    const plan = store.hirePurchasePlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Lipa Mdogo Mdogo plan not found.' });
      return;
    }
    if (plan.status === 'Released') {
      res.status(400).json({ error: 'Released plans cannot be cancelled.' });
      return;
    }
    const actor = opts.getActor(req);
    plan.status = 'Cancelled';
    plan.updatedAt = new Date().toISOString();
    addAuditLog(actor.name, actor.role, 'HP_PLAN_CANCELLED', plan.quoteNumber, 'Lipa Mdogo Mdogo plan cancelled by admin.');
    persistStore();
    res.json({ plan });
  });
}
