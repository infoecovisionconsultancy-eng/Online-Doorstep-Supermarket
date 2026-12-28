import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import {
  addAuditLog,
  clearDemoOrdersAndRecords,
  getDataEncryptionKey,
  getEnvAdminPassword,
  getStore,
  hashPassword,
  persistStore,
  resetDemoStore,
  signSessionToken,
  toPublicProduct,
  verifyEnvSecret,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './server/store';
import {
  createOrReplaceSignupChallenge,
  getEmailOtpProviderMode,
  getEmailStatusSummary,
  getPublicSignupMode,
  resendSignupChallengeOtp,
  verifyAndConsumeSignupOtp,
} from './server/emailOtp';
import {
  getMpesaStatusSummary,
  initiateDarajaStkPush,
  isAmountMatched,
  parseMpesaCallbackBody,
  verifyCallbackToken,
} from './server/mpesa';
import { isValidOtpFormat, validateCustomerSignupInput } from './src/utils/otp';
import { parseCatalogueCsv } from './src/utils/catalogueCsv';
import { GoogleGenAI } from '@google/genai';
import {
  calculateCartTotals,
  calculateFinancialSummary,
  generateSku,
  hasPermission,
  isValidImageUrlOrDataUrl,
  normalizeBarcode,
  normalizeKenyanPhone,
  validateBankAccountInput,
  validatePromoCode,
} from './src/utils/commerce';
import type {
  BankAccount,
  DeliveryLocation,
  LocationCategory,
  LocationCoordSource,
  Order,
  OrderStatus,
  PaymentMethod,
  StaffRole,
} from './src/shared/types';
import {
  aggregateOrdersByZoneAndNeighbourhood,
  calculateDynamicDeliveryFee,
  calculateTransportCommission,
  filterLocations,
  isDuplicateLocation,
  isZoneCheckoutAllowed,
} from './src/utils/locations';
import {
  calculateDiscountInfo,
  haversineDistanceKm,
  productMatchesAudience,
} from './src/utils/audiences';
import { findBarcodeReferencePreset } from './server/barcodeCatalog';
import { registerHirePurchaseRoutes, runHirePurchaseDueAlerts } from './server/hirePurchaseRoutes';
import { registerMarketingRoutes } from './server/marketing';
import { rateLimit } from 'express-rate-limit';
import { countHit, recordBlocked } from './server/infra';
import { checkSecondFactor, registerSecurityRoutes } from './server/twoFactor';
import { registerStudioRoutes } from './server/studio';
import { flushStore, initStore } from './server/store';
import {
  escapeCsvCell,
  evaluatePasswordStrength,
  generateStrongPassword,
  maskAddress,
  maskEmail,
  maskPhone,
} from './src/utils/security';
import { IMG_PANTRY } from './server/seedData';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Security headers (iframe-compatible: intentionally omits X-Frame-Options)
app.use((req, res, next) => {
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  next();
});

// Rate limiter for auth and sensitive routes, shared through Redis when configured
function createRateLimiter(bucketPrefix: string, maxRequests: number, windowMs: number) {
  return rateLimit({
    windowMs,
    limit: maxRequests,
    legacyHeaders: false,
    standardHeaders: 'draft-7',
    store: {
      increment: async (key) => {
        const { count, ttlMs } = await countHit(`${bucketPrefix}:${key}`, windowMs);
        return { totalHits: count, resetTime: new Date(Date.now() + ttlMs) };
      },
      // Only used when successful requests are skipped, which no limiter here does
      decrement: () => {},
      resetKey: () => {},
    },
    handler: (req, res) => {
      const resetTime = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
      const retrySecs = Math.max(1, Math.ceil(((resetTime?.getTime() ?? 0) - Date.now()) / 1000));
      recordBlocked({ at: new Date().toISOString(), ip: req.ip || 'unknown', area: bucketPrefix });
      res.setHeader('Retry-After', String(retrySecs));
      res.status(429).json({ error: `Too many requests. Please wait ${retrySecs}s and try again.` });
    },
  });
}

const authRateLimit = createRateLimiter('auth', 20, 15 * 60_000);
const adminAuthRateLimit = createRateLimiter('admin-auth', 15, 15 * 60_000);
const otpRequestRateLimit = createRateLimiter('otp-req', 10, 15 * 60_000);
const otpVerifyRateLimit = createRateLimiter('otp-verify', 15, 15 * 60_000);

declare global {
  namespace Express {
    interface Request {
      session?: SessionPayload | null;
    }
  }
}

function extractSession(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return verifySessionToken(authHeader.slice(7));
  }
  return null;
}

app.use((req: Request, _res: Response, next: NextFunction) => {
  req.session = extractSession(req);
  next();
});

function sanitizeCustomer(c: ReturnType<typeof getStore>['customers'][number]) {
  const { passwordHash: _omit, ...rest } = c;
  void _omit;
  return rest;
}

function sanitizeStaff(s: ReturnType<typeof getStore>['staff'][number]) {
  const { passwordHash: _omit, ...rest } = s;
  void _omit;
  return rest;
}

// ---------- HEALTH & CONFIG ----------
app.get('/api/health', (_req, res) => {
  const store = getStore();
  const mpesa = getMpesaStatusSummary();
  res.json({
    ok: true,
    products: store.products.length,
    categories: store.categories.length,
    mpesaConfigured: mpesa.configured,
    mpesaLiveReady: mpesa.liveReady,
    mpesaEnvironment: mpesa.environment,
  });
});

app.get('/api/payments/mpesa/status', (_req, res) => {
  const mpesa = getMpesaStatusSummary();
  res.json({
    configured: mpesa.configured,
    liveReady: mpesa.liveReady,
    environment: mpesa.environment,
    transactionType: mpesa.transactionType,
  });
});

// ---------- AUTH ----------
app.get('/api/auth/signup-mode', (_req, res) => {
  res.json(getPublicSignupMode());
});

// Direct registration is allowed ONLY when production has no email provider configured yet
// and OTP_EMAIL_REQUIRED is not set. Accounts created this way are strictly marked verified: false.
app.post('/api/auth/register', authRateLimit, (req, res) => {
  const { signupMode } = getPublicSignupMode();
  if (signupMode !== 'direct') {
    res.status(400).json({
      code: 'OTP_VERIFICATION_REQUIRED',
      error: 'Email OTP verification is required to create a new customer account. Request a verification code first.',
    });
    return;
  }

  const checked = validateCustomerSignupInput({
    fullName: String(req.body?.fullName ?? ''),
    email: String(req.body?.email ?? ''),
    phone: String(req.body?.phone ?? ''),
    password: String(req.body?.password ?? ''),
    confirmPassword: req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : undefined,
  });
  if (!checked.ok) {
    res.status(400).json({ error: checked.error });
    return;
  }

  const store = getStore();
  if (
    store.customers.some((c) => c.email.toLowerCase() === checked.email) ||
    store.staff.some((s) => s.email.toLowerCase() === checked.email)
  ) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const customer = {
    id: `cust-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    fullName: checked.fullName,
    email: checked.email,
    phone: checked.phone,
    role: 'customer' as const,
    passwordHash: hashPassword(String(req.body.password)),
    addresses: [],
    wishlistIds: [],
    marketingOptIn: false,
    smsOptIn: true,
    loyaltyPoints: 50,
    verified: false,
    createdAt: nowIso,
  };
  store.customers.push(customer);
  addAuditLog(
    customer.fullName,
    'customer',
    'CUSTOMER_REGISTER_UNVERIFIED',
    customer.id,
    `Registered ${customer.email} (email verification pending mail provider setup)`
  );
  persistStore();

  const token = signSessionToken({
    userId: customer.id,
    email: customer.email,
    fullName: customer.fullName,
    kind: 'customer',
    role: 'customer',
  });
  res.status(201).json({
    token,
    user: sanitizeCustomer(customer),
    emailVerificationPending: true,
  });
});

app.post('/api/auth/register/request-otp', otpRequestRateLimit, async (req, res) => {
  const { signupMode } = getPublicSignupMode();
  if (signupMode === 'direct') {
    res.status(409).json({
      code: 'EMAIL_OTP_UNAVAILABLE_USE_DIRECT',
      error: 'Email verification is not active yet. Submit again to create your account directly.',
    });
    return;
  }
  const checked = validateCustomerSignupInput({
    fullName: String(req.body?.fullName ?? ''),
    email: String(req.body?.email ?? ''),
    phone: String(req.body?.phone ?? ''),
    password: String(req.body?.password ?? ''),
    confirmPassword: req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : undefined,
  });
  if (!checked.ok) {
    res.status(400).json({ error: checked.error });
    return;
  }

  const store = getStore();
  if (
    store.customers.some((c) => c.email.toLowerCase() === checked.email) ||
    store.staff.some((s) => s.email.toLowerCase() === checked.email)
  ) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const result = await createOrReplaceSignupChallenge({
    fullName: checked.fullName,
    email: checked.email,
    phone: checked.phone,
    passwordHash: hashPassword(String(req.body.password)),
  });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  addAuditLog(checked.fullName, 'guest', 'CUSTOMER_OTP_REQUESTED', checked.email, `OTP sent via ${result.deliveryMode}`);
  persistStore();
  res.json(result);
});

app.post('/api/auth/register/resend-otp', otpRequestRateLimit, async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : undefined;
  if (!email) {
    res.status(400).json({ error: 'Email address is required.' });
    return;
  }
  const result = await resendSignupChallengeOtp({ challengeId, email });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.post('/api/auth/register/verify-otp', otpVerifyRateLimit, (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const otp = String(req.body?.otp ?? '').trim();
  const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : undefined;

  if (!email || !isValidOtpFormat(otp)) {
    res.status(400).json({ error: 'Enter the 6-digit verification code sent to your email.' });
    return;
  }

  const verified = verifyAndConsumeSignupOtp({ challengeId, email, otp });
  if (!verified.ok) {
    res.status(verified.status).json({ error: verified.error });
    return;
  }

  const store = getStore();
  if (
    store.customers.some((c) => c.email.toLowerCase() === verified.signup.email) ||
    store.staff.some((s) => s.email.toLowerCase() === verified.signup.email)
  ) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const customer = {
    id: `cust-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    fullName: verified.signup.fullName,
    email: verified.signup.email,
    phone: verified.signup.phone,
    role: 'customer' as const,
    passwordHash: verified.signup.passwordHash,
    addresses: [],
    wishlistIds: [],
    marketingOptIn: false,
    smsOptIn: true,
    loyaltyPoints: 50,
    verified: true,
    emailVerifiedAt: nowIso,
    createdAt: nowIso,
  };
  store.customers.push(customer);
  addAuditLog(
    customer.fullName,
    'customer',
    'CUSTOMER_REGISTER_OTP_VERIFIED',
    customer.id,
    `Verified email & registered ${customer.email}`
  );
  persistStore();

  const token = signSessionToken({
    userId: customer.id,
    email: customer.email,
    fullName: customer.fullName,
    kind: 'customer',
    role: 'customer',
  });
  res.status(201).json({ token, user: sanitizeCustomer(customer) });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const store = getStore();
  const emailLower = email.trim().toLowerCase();
  const staffMatch = store.staff.find((s) => s.email.toLowerCase() === emailLower);
  if (staffMatch) {
    if (!staffMatch.active) {
      res.status(403).json({ error: 'Staff account is suspended.' });
      return;
    }
    if (!staffMatch.passwordHash || !verifyPassword(password, staffMatch.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (checkSecondFactor(staffMatch.id, undefined) !== 'ok') {
      res.status(401).json({ error: 'Two-step sign-in is on. Sign in through the Admin Dashboard.' });
      return;
    }
    staffMatch.lastActiveAt = new Date().toISOString();
    persistStore();
    const token = signSessionToken(
      {
        userId: staffMatch.id,
        email: staffMatch.email,
        fullName: staffMatch.fullName,
        kind: 'staff',
        role: staffMatch.role,
      },
      {
        tokenVersion: store.security.tokenVersion,
        ttlMs: store.security.sessionTimeoutMinutes * 60_000,
      }
    );
    res.json({ token, kind: 'staff', user: sanitizeStaff(staffMatch) });
    return;
  }
  const customer = store.customers.find((c) => c.email.toLowerCase() === emailLower);
  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signSessionToken({
    userId: customer.id,
    email: customer.email,
    fullName: customer.fullName,
    kind: 'customer',
    role: 'customer',
  });
  res.json({ token, kind: 'customer', user: sanitizeCustomer(customer) });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session) {
    res.status(401).json({ error: 'Not signed in.' });
    return;
  }
  const store = getStore();
  if (req.session.kind === 'staff') {
    const s = store.staff.find((m) => m.id === req.session!.userId);
    if (!s) {
      res.status(401).json({ error: 'Session expired.' });
      return;
    }
    res.json({ kind: 'staff', user: sanitizeStaff(s) });
    return;
  }
  const c = store.customers.find((m) => m.id === req.session!.userId);
  if (!c) {
    res.status(401).json({ error: 'Session expired.' });
    return;
  }
  res.json({ kind: 'customer', user: sanitizeCustomer(c) });
});

app.put('/api/auth/profile', (req, res) => {
  if (!req.session || req.session.kind !== 'customer') {
    res.status(401).json({ error: 'Sign in as a customer to update your profile.' });
    return;
  }
  const store = getStore();
  const c = store.customers.find((m) => m.id === req.session!.userId);
  if (!c) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (typeof req.body.fullName === 'string' && req.body.fullName.trim().length >= 2) {
    c.fullName = req.body.fullName.trim();
  }
  if (typeof req.body.phone === 'string') {
    const normalized = normalizeKenyanPhone(req.body.phone);
    if (!normalized) {
      res.status(400).json({ error: 'Invalid Kenyan mobile number.' });
      return;
    }
    c.phone = normalized;
  }
  if (typeof req.body.marketingOptIn === 'boolean') c.marketingOptIn = req.body.marketingOptIn;
  if (typeof req.body.smsOptIn === 'boolean') c.smsOptIn = req.body.smsOptIn;
  persistStore();
  res.json({ user: sanitizeCustomer(c) });
});

app.post('/api/auth/addresses', (req, res) => {
  if (!req.session || req.session.kind !== 'customer') {
    res.status(401).json({ error: 'Please sign in to save addresses.' });
    return;
  }
  const store = getStore();
  const c = store.customers.find((m) => m.id === req.session!.userId);
  if (!c) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const zone = store.zones.find((z) => z.id === req.body.zoneId && z.active);
  if (!zone) {
    res.status(400).json({ error: 'Selected delivery zone is not currently active.' });
    return;
  }
  const addr = {
    id: `addr-${Date.now()}`,
    label: String(req.body.label || zone.estate).slice(0, 60),
    zoneId: zone.id,
    county: zone.county,
    town: zone.town,
    estate: zone.estate,
    streetAddress: String(req.body.streetAddress || '').trim(),
    landmark: String(req.body.landmark || '').trim(),
    phone: normalizeKenyanPhone(String(req.body.phone || c.phone)) || c.phone,
    isDefault: c.addresses.length === 0 || Boolean(req.body.isDefault),
  };
  if (!addr.streetAddress) {
    res.status(400).json({ error: 'Street or building address is required.' });
    return;
  }
  if (addr.isDefault) {
    c.addresses.forEach((a) => (a.isDefault = false));
  }
  c.addresses.push(addr);
  persistStore();
  res.status(201).json({ user: sanitizeCustomer(c) });
});

// ---------- PUBLIC STOREFRONT ----------
app.get('/api/storefront', (_req, res) => {
  const store = getStore();
  res.json({
    categories: store.categories,
    zones: store.zones,
    locations: store.locations.filter((l) => l.active),
    branches: store.branches.filter((b) => b.active),
    promotions: store.promotions.filter((p) => p.active),
    products: store.products.filter((p) => p.status !== 'draft').map(toPublicProduct),
    bankAccounts: store.bankAccounts.filter((b) => b.active),
    demoCleared: store.demoCleared,
  });
});

app.get('/api/locations', (req, res) => {
  const store = getStore();
  const includeInactive = req.query.includeInactive === 'true';
  const list = filterLocations(store.locations, {
    county: typeof req.query.county === 'string' ? req.query.county : undefined,
    zoneId: typeof req.query.zoneId === 'string' ? req.query.zoneId : undefined,
    neighbourhood: typeof req.query.neighbourhood === 'string' ? req.query.neighbourhood : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    query: typeof req.query.q === 'string' ? req.query.q : undefined,
    activeOnly: !includeInactive,
    verifiedOnly: req.query.verifiedOnly === 'true',
  });
  res.json({ locations: list, total: list.length });
});

app.get('/api/bank-accounts', (_req, res) => {
  const store = getStore();
  res.json({ bankAccounts: store.bankAccounts.filter((b) => b.active) });
});

app.get('/api/products', (req, res) => {
  const store = getStore();
  let list = store.products.filter((p) => p.status !== 'draft').map(toPublicProduct);
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const subcategory = String(req.query.subcategory || '').trim().toLowerCase();
  const brand = String(req.query.brand || '').trim().toLowerCase();
  const branchId = String(req.query.branchId || '').trim();
  const audience = String(req.query.audience || '').trim();
  const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : NaN;
  const inStockOnly = req.query.inStock === 'true';
  const sort = String(req.query.sort || 'featured');
  if (audience && audience !== 'all') {
    list = list.filter((p) => productMatchesAudience(p, audience));
  }
  if (q) {
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.audienceTags || []).some((t) => t.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') {
    list = list.filter((p) => p.categoryId === category || p.categorySlug === category);
  }
  if (subcategory && subcategory !== 'all') {
    list = list.filter((p) => p.subcategory.toLowerCase() === subcategory);
  }
  if (brand && brand !== 'all') {
    list = list.filter((p) => p.brand.toLowerCase() === brand);
  }
  if (branchId && branchId !== 'all') {
    list = list.filter((p) => (p.branchStock[branchId] ?? 0) > 0);
  }
  if (Number.isFinite(maxPriceRaw) && maxPriceRaw > 0) {
    list = list.filter((p) => (p.discountedPrice ?? p.sellingPrice) <= maxPriceRaw);
  }
  if (inStockOnly) {
    list = list.filter((p) => p.availableQuantity > 0);
  }
  if (sort === 'price_asc') {
    list.sort((a, b) => (a.discountedPrice ?? a.sellingPrice) - (b.discountedPrice ?? b.sellingPrice));
  } else if (sort === 'price_desc') {
    list.sort((a, b) => (b.discountedPrice ?? b.sellingPrice) - (a.discountedPrice ?? a.sellingPrice));
  } else if (sort === 'newest') {
    list.sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
  } else if (sort === 'bestseller') {
    list.sort((a, b) => Number(b.bestSeller) - Number(a.bestSeller));
  }
  res.json({ products: list, total: list.length });
});

app.get('/api/products/barcode/:code', (req, res) => {
  const cleaned = normalizeBarcode(String(req.params.code || ''));
  if (!cleaned) {
    res.status(400).json({ error: 'Enter or scan a valid barcode (at least 4 characters).' });
    return;
  }
  const store = getStore();
  const isAdmin =
    req.session?.kind === 'staff' &&
    req.session.tv === store.security.tokenVersion &&
    hasPermission(req.session.role as StaffRole, 'admin.all');

  const match = store.products.find(
    (p) => p.barcode.toUpperCase() === cleaned.toUpperCase() || p.sku.toUpperCase() === cleaned.toUpperCase()
  );
  if (match) {
    const pricing = calculateDiscountInfo(match.sellingPrice, match.discountedPrice);
    res.json({
      found: true,
      source: 'store',
      barcode: cleaned,
      pricing,
      product: isAdmin ? match : toPublicProduct(match),
    });
    return;
  }

  const preset = findBarcodeReferencePreset(cleaned);
  if (preset) {
    const pricing = calculateDiscountInfo(preset.sellingPrice, preset.discountedPrice);
    const publicPreset = {
      barcode: preset.barcode,
      name: preset.name,
      brand: preset.brand,
      categoryId: preset.categoryId,
      subcategory: preset.subcategory,
      unit: preset.unit,
      weight: preset.weight,
      sellingPrice: preset.sellingPrice,
      discountedPrice: preset.discountedPrice,
      description: preset.description,
      ...(isAdmin ? { buyingPrice: preset.buyingPrice } : {}),
    };
    res.json({
      found: true,
      source: 'reference_preset',
      barcode: cleaned,
      pricing,
      preset: publicPreset,
    });
    return;
  }

  res.status(404).json({
    found: false,
    barcode: cleaned,
    error: 'Barcode not yet in catalogue. Snap or upload a product photo to install its details.',
  });
});

app.get('/api/products/:id', (req, res) => {
  const store = getStore();
  const product = store.products.find((p) => p.id === req.params.id && p.status !== 'draft');
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const reviews = store.reviews.filter((r) => r.productId === product.id && r.moderated);
  res.json({ product: toPublicProduct(product), reviews });
});

app.post('/api/products/:id/reviews', (req, res) => {
  const store = getStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();
  const customerName = String(req.body.customerName || req.session?.fullName || '').trim();
  if (!customerName || comment.length < 5 || !Number.isFinite(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Provide your name, a 1-5 rating, and a short review.' });
    return;
  }
  const verifiedPurchase = store.orders.some(
    (o) =>
      (req.session?.userId && o.customerId === req.session.userId) &&
      o.items.some((i) => i.productId === product.id)
  );
  const review = {
    id: `rev-${Date.now()}`,
    productId: product.id,
    customerName,
    rating: Math.round(rating),
    comment,
    verifiedPurchase,
    createdAt: new Date().toISOString(),
    moderated: true,
  };
  store.reviews.unshift(review);
  const prodReviews = store.reviews.filter((r) => r.productId === product.id);
  product.reviewCount = prodReviews.length;
  product.rating = Number((prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length).toFixed(1));
  persistStore();
  res.status(201).json({ review });
});

app.post('/api/promotions/validate', (req, res) => {
  const store = getStore();
  const code = String(req.body.code || '').trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);
  const promo = store.promotions.find((p) => p.code.toUpperCase() === code);
  const result = validatePromoCode(promo, subtotal);
  if (!result.valid) {
    res.status(400).json({ valid: false, error: result.reason });
    return;
  }
  res.json({ promo, ...result });
});

app.post('/api/cart/quote', (req, res) => {
  const store = getStore();
  const items: Array<{ productId: string; variationId?: string; quantity: number }> = Array.isArray(req.body.items)
    ? req.body.items
    : [];
  const zone = store.zones.find((z) => z.id === req.body.zoneId && z.active) ?? null;
  const promoCode = String(req.body.promoCode || '').trim().toUpperCase();
  const promo = promoCode ? store.promotions.find((p) => p.code.toUpperCase() === promoCode) : null;

  const resolved = [];
  const stockIssues: string[] = [];
  for (const item of items) {
    const product = store.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const variation = item.variationId ? product.variations.find((v) => v.id === item.variationId) : undefined;
    const unitPrice = (product.discountedPrice ?? product.sellingPrice) + (variation?.priceDelta ?? 0);
    const maxStock = product.availableQuantity;
    if (qty > maxStock) {
      stockIssues.push(`${product.name}: only ${maxStock} left in stock.`);
    }
    resolved.push({
      productId: product.id,
      variationId: variation?.id,
      variationLabel: variation?.label ?? product.unit,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      imageUrl: product.imageUrl,
      unitPrice,
      quantity: Math.min(qty, Math.max(0, maxStock)),
      maxStock,
      lineTotal: unitPrice * Math.min(qty, Math.max(0, maxStock)),
    });
  }
  const totals = calculateCartTotals({ items: resolved, promo, zone });
  res.json({ items: resolved, stockIssues, ...totals });
});

// ---------- CHECKOUT & ORDERS ----------
const createOrderSchema = z.object({
  idempotencyKey: z.string().min(4).max(120).optional(),
  customerName: z.string().trim().min(2),
  customerEmail: z.string().trim().email(),
  customerPhone: z.string().trim().min(9),
  zoneId: z.string().min(1),
  county: z.string().trim().optional().default('Nairobi'),
  neighbourhood: z.string().trim().optional().default(''),
  landmarkLocationId: z.string().trim().nullable().optional(),
  deliveryAddress: z.string().trim().min(4),
  landmark: z.string().trim().optional().default(''),
  distanceKm: z.number().finite().min(0).max(100).nullable().optional(),
  adminZoneOverride: z.boolean().optional().default(false),
  deliveryCoords: z
    .object({
      lat: z.number().finite().min(-90).max(90),
      lng: z.number().finite().min(-180).max(180),
    })
    .optional(),
  deliveryDate: z.string().min(8),
  timeSlot: z.string().min(3),
  deliveryInstructions: z.string().trim().optional().default(''),
  contactBeforeArrival: z.boolean().optional().default(true),
  paymentMethod: z.enum(['mpesa', 'cod', 'bank_transfer', 'card']),
  mpesaPhone: z.string().optional(),
  bankAccountId: z.string().trim().max(80).optional(),
  bankReference: z.string().trim().max(60).optional(),
  promoCode: z.string().optional(),
  items: z.array(z.object({ productId: z.string(), variationId: z.string().optional(), quantity: z.number().int().positive() })).min(1),
});

app.post('/api/orders', async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required checkout fields.' });
    return;
  }
  const data = parsed.data;
  const store = getStore();

  // Idempotency guard prevents duplicate order creation on double-click
  const idemKey = data.idempotencyKey;
  if (idemKey && store.idempotencyMap[idemKey]) {
    const existing = store.orders.find((o) => o.id === store.idempotencyMap[idemKey]);
    if (existing) {
      res.status(200).json({ order: existing, duplicatePrevented: true });
      return;
    }
  }

  const normalizedPhone = normalizeKenyanPhone(data.customerPhone);
  if (!normalizedPhone) {
    res.status(400).json({ error: 'Please provide a valid Kenyan mobile number.' });
    return;
  }

  const zone = store.zones.find((z) => z.id === data.zoneId) ?? null;
  const isStaffOverrideAuthorized =
    Boolean(data.adminZoneOverride) &&
    req.session?.kind === 'staff' &&
    hasPermission(req.session.role as StaffRole, 'delivery.manage');
  const zoneGuard = isZoneCheckoutAllowed(zone, isStaffOverrideAuthorized);
  if (!zone || !zoneGuard.allowed) {
    res.status(400).json({ error: zoneGuard.reason || 'We do not currently deliver to the selected location.' });
    return;
  }

  // Validate stock & recalculate prices strictly server-side
  const orderItems = [];
  for (const item of data.items) {
    const product = store.products.find((p) => p.id === item.productId);
    if (!product) {
      res.status(400).json({ error: 'One or more products are no longer available.' });
      return;
    }
    if (product.availableQuantity < item.quantity) {
      res.status(409).json({
        error: `Insufficient stock for ${product.name}. Only ${product.availableQuantity} available.`,
      });
      return;
    }
    const variation = item.variationId ? product.variations.find((v) => v.id === item.variationId) : undefined;
    const unitPrice = (product.discountedPrice ?? product.sellingPrice) + (variation?.priceDelta ?? 0);
    orderItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      variationLabel: variation?.label ?? product.unit,
      unit: product.unit,
      quantity: item.quantity,
      unitPrice,
      buyingPrice: product.buyingPrice,
      lineTotal: unitPrice * item.quantity,
      imageUrl: product.imageUrl,
    });
  }

  const promoCodeUpper = (data.promoCode || '').trim().toUpperCase();
  const promo = promoCodeUpper ? store.promotions.find((p) => p.code.toUpperCase() === promoCodeUpper) : null;
  const totals = calculateCartTotals({ items: orderItems, promo, zone });
  const promoResult = promo ? validatePromoCode(promo, totals.subtotal) : null;
  const branchObj = store.branches.find((b) => b.id === zone.branchId);
  const computedDistanceKm =
    typeof data.distanceKm === 'number' && Number.isFinite(data.distanceKm) && data.distanceKm > 0
      ? data.distanceKm
      : data.deliveryCoords && branchObj && typeof branchObj.lat === 'number' && typeof branchObj.lng === 'number'
        ? haversineDistanceKm({ lat: branchObj.lat, lng: branchObj.lng }, data.deliveryCoords)
        : null;
  const hasHeavyItems = orderItems.some((line) => {
    const prod = store.products.find((p) => p.id === line.productId);
    return Boolean(prod && (prod.categoryId === 'cat-furniture' || prod.subcategory === 'Major Appliances' || prod.subcategory === 'Televisions'));
  });
  const feeBreakdown = calculateTransportCommission({
    zone,
    subtotalAfterDiscount: Math.max(0, totals.subtotal - totals.discountAmount),
    distanceKm: computedDistanceKm,
    hasHeavyItems,
    promoFreeDelivery: Boolean(promoResult?.valid && promoResult.freeDelivery),
  });
  // Preserve backward compatibility with legacy fee callers
  void calculateDynamicDeliveryFee;
  totals.deliveryFee = feeBreakdown.totalFee;
  totals.totalAmount = Math.max(0, totals.subtotal - totals.discountAmount + totals.deliveryFee);

  if (totals.subtotal < zone.minOrderValue) {
    res.status(400).json({
      error: `Minimum order value for ${zone.name} is KSh ${zone.minOrderValue.toLocaleString('en-KE')}.`,
    });
    return;
  }

  // Deduct stock atomically & record movements
  for (const line of orderItems) {
    const product = store.products.find((p) => p.id === line.productId)!;
    product.availableQuantity = Math.max(0, product.availableQuantity - line.quantity);
    product.branchStock[zone.branchId] = Math.max(0, (product.branchStock[zone.branchId] ?? 0) - line.quantity);
    if (product.availableQuantity === 0) product.status = 'out_of_stock';
    store.stockMovements.unshift({
      id: `mv-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      branchId: zone.branchId,
      type: 'reserve',
      quantityDelta: -line.quantity,
      note: 'Reserved for new customer checkout',
      actor: 'Order Engine',
      createdAt: new Date().toISOString(),
    });
  }

  if (promo && !totals.promoError) {
    promo.usedCount += 1;
  }

  const nextNum = 1001 + store.orders.length;
  const orderNumber = `ODS-2026-${nextNum}`;
  const orderId = `ord-${Date.now()}`;
  const selectedBank =
    data.paymentMethod === 'bank_transfer'
      ? store.bankAccounts.find((b) => b.active && b.id === data.bankAccountId) ??
        store.bankAccounts.find((b) => b.active && b.isDefault) ??
        store.bankAccounts.find((b) => b.active) ??
        null
      : null;

  const mpesaStatus = getMpesaStatusSummary();
  let stkResult: Awaited<ReturnType<typeof initiateDarajaStkPush>> | null = null;
  if (data.paymentMethod === 'mpesa') {
    stkResult = await initiateDarajaStkPush({
      phone: data.mpesaPhone || normalizedPhone,
      amount: totals.totalAmount,
      accountReference: orderNumber,
      transactionDesc: `Order ${orderNumber}`,
    });
    if (!stkResult.ok) {
      res.status(502).json({
        error: stkResult.error || 'Unable to send M-Pesa STK Push right now. Please try again or choose another method.',
      });
      return;
    }
  }

  const cleanBankRef = data.bankReference ? data.bankReference.trim().toUpperCase().replace(/[^A-Z0-9\-_/ ]/g, '') : '';
  const paymentRef =
    data.paymentMethod === 'bank_transfer'
      ? cleanBankRef || `BANK-PENDING-${nextNum}`
      : data.paymentMethod === 'mpesa'
        ? stkResult?.checkoutRequestId || `SBX-MPESA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
        : data.paymentMethod === 'cod'
          ? `COD-DUE-${nextNum}`
          : `CARD-PENDING-${nextNum}`;

  const nowIso = new Date().toISOString();
  const order: Order = {
    id: orderId,
    orderNumber,
    source: 'online',
    branchId: zone.branchId,
    customerId: req.session?.kind === 'customer' ? req.session.userId : null,
    customerName: data.customerName,
    customerEmail: data.customerEmail,
    customerPhone: normalizedPhone,
    zoneId: zone.id,
    zoneName: zone.name,
    county: data.county || zone.county,
    neighbourhood: data.neighbourhood || zone.estate,
    landmarkLocationId: data.landmarkLocationId ?? null,
    deliveryAddress: data.deliveryAddress,
    landmark: data.landmark,
    distanceKm: computedDistanceKm ?? null,
    adminZoneOverride: isStaffOverrideAuthorized || undefined,
    deliveryCoords: data.deliveryCoords ?? null,
    liveLocation: null,
    deliveryDate: data.deliveryDate,
    timeSlot: data.timeSlot,
    deliveryInstructions: data.deliveryInstructions,
    contactBeforeArrival: data.contactBeforeArrival,
    items: orderItems,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    promoCode: promo && !totals.promoError ? promo.code : null,
    deliveryFee: totals.deliveryFee,
    baseTransportFee: feeBreakdown.waivedReason ? 0 : feeBreakdown.baseFee,
    distanceTransportFee: feeBreakdown.waivedReason ? 0 : feeBreakdown.distanceFee,
    bulkyHandlingFee: feeBreakdown.bulkyFee,
    transportCommission: feeBreakdown.transportCommission,
    riderPayout: feeBreakdown.riderPayout,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    costOfGoodsSold: orderItems.reduce((s, i) => s + i.buyingPrice * i.quantity, 0),
    paymentMethod: data.paymentMethod as PaymentMethod,
    paymentStatus: data.paymentMethod === 'mpesa' ? 'Processing' : 'Pending',
    paymentReference: paymentRef,
    bankAccountId: selectedBank?.id ?? null,
    bankName: selectedBank?.bankName ?? null,
    bankAccountNumber: selectedBank?.accountNumber ?? null,
    orderStatus: data.paymentMethod === 'mpesa' ? 'Payment processing' : 'Pending',
    riderId: null,
    riderName: null,
    deliveryConfirmationCode: String(1000 + Math.floor(Math.random() * 8999)),
    deliveryProofNote: null,
    activity: [
      {
        at: nowIso,
        status: data.paymentMethod === 'mpesa' ? 'Payment processing' : 'Pending',
        note:
          data.paymentMethod === 'mpesa'
            ? stkResult?.mode === 'live'
              ? `Safaricom M-Pesa STK Push sent to ${data.mpesaPhone || normalizedPhone} (Ref: ${paymentRef}). Awaiting PIN confirmation.`
              : 'M-Pesa STK Push sandbox request queued (configure Safaricom Daraja credentials for live payments).'
            : data.paymentMethod === 'bank_transfer'
              ? `Bank transfer${selectedBank ? ` to ${selectedBank.bankName} (${selectedBank.accountNumber})` : ''} — reference ${paymentRef} logged for verification.`
              : 'Order placed — Cash on Delivery selected.',
        actor: data.customerName,
      },
    ],
    createdAt: nowIso,
    isDemoData: false,
  };

  store.orders.unshift(order);
  store.payments.unshift({
    id: `pay-${Date.now()}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    method: order.paymentMethod,
    amount: order.totalAmount,
    status: order.paymentStatus,
    reference: paymentRef,
    phoneNumber: data.mpesaPhone || normalizedPhone,
    bankAccountId: selectedBank?.id ?? null,
    bankName: selectedBank?.bankName ?? null,
    bankAccountNumber: selectedBank?.accountNumber ?? null,
    channelNote:
      data.paymentMethod === 'mpesa'
        ? stkResult?.mode === 'live'
          ? `Safaricom Daraja STK Push (${mpesaStatus.environment})`
          : 'Daraja API Sandbox Request (not a live charge)'
        : data.paymentMethod === 'bank_transfer'
          ? selectedBank
            ? `Bank Transfer · ${selectedBank.bankName} (${selectedBank.accountNumber}) — Awaiting Finance Verification`
            : 'Bank Transfer — Awaiting Finance Verification'
          : data.paymentMethod === 'card'
            ? 'Card gateway placeholder — configure Stripe/Pesapal keys'
            : 'Pay cash on doorstep arrival',
    createdAt: nowIso,
    isDemoData: false,
  });

  if (data.idempotencyKey) {
    store.idempotencyMap[data.idempotencyKey] = order.id;
  }
  addAuditLog(data.customerName, 'customer', 'ORDER_CREATE', order.orderNumber, `Total KSh ${order.totalAmount} (${order.paymentMethod})`);
  persistStore();

  res.status(201).json({
    order,
    paymentNotice:
      data.paymentMethod === 'mpesa'
        ? stkResult?.mode === 'live'
          ? stkResult.customerMessage || 'M-Pesa prompt sent to your phone. Enter your M-Pesa PIN to complete payment.'
          : 'Sandbox mode: Add your Safaricom Daraja server secrets (MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_CALLBACK_URL) and publish to receive live M-Pesa payments.'
        : data.paymentMethod === 'bank_transfer'
          ? selectedBank
            ? `Transfer KSh ${order.totalAmount.toLocaleString('en-KE')} to ${selectedBank.bankName} (${selectedBank.accountNumber}) using reference ${order.orderNumber}. Finance will verify and confirm your order.`
            : `Order reserved. Please submit your bank transfer reference once payment is sent so our Finance team can verify and dispatch.`
          : undefined,
  });
});

app.put('/api/orders/:id/bank-reference', (req, res) => {
  const store = getStore();
  const key = req.params.id.trim().toUpperCase();
  const order = store.orders.find(
    (o) => o.id === req.params.id || o.orderNumber.toUpperCase() === key
  );
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.paymentMethod !== 'bank_transfer') {
    res.status(400).json({ error: 'This order does not use bank transfer payment.' });
    return;
  }
  if (order.paymentStatus === 'Successful' || order.paymentStatus === 'Refunded') {
    res.status(400).json({ error: `Payment is already ${order.paymentStatus.toLowerCase()} and cannot be modified.` });
    return;
  }
  const rawRef = typeof req.body.bankReference === 'string' ? req.body.bankReference.trim() : '';
  const cleaned = rawRef.toUpperCase().replace(/[^A-Z0-9\-_/ ]/g, '').trim();
  if (cleaned.length < 4 || cleaned.length > 48) {
    res.status(400).json({ error: 'Enter a valid bank transfer reference (4–48 letters, numbers, or hyphens).' });
    return;
  }
  const nowIso = new Date().toISOString();
  order.paymentReference = cleaned;
  order.paymentStatus = 'Processing';
  order.activity.push({
    at: nowIso,
    status: order.orderStatus,
    note: `Customer submitted bank transfer reference ${cleaned} — awaiting Finance verification.`,
    actor: req.session?.fullName || order.customerName,
  });
  const payment = store.payments.find((p) => p.orderId === order.id);
  if (payment) {
    payment.reference = cleaned;
    payment.status = 'Processing';
    payment.channelNote = order.bankName
      ? `Bank Transfer · ${order.bankName} (${order.bankAccountNumber || ''}) — Reference submitted, awaiting verification`
      : 'Bank Transfer — Reference submitted, awaiting verification';
  }
  addAuditLog(req.session?.fullName || order.customerName, req.session?.role || 'customer', 'BANK_REF_SUBMIT', order.orderNumber, `Submitted reference ${cleaned}`);
  persistStore();
  res.json({ order });
});

app.get('/api/orders/track/:orderNumber', (req, res) => {
  const store = getStore();
  const num = req.params.orderNumber.trim().toUpperCase();
  const order = store.orders.find((o) => o.orderNumber.toUpperCase() === num);
  if (!order) {
    res.status(404).json({ error: 'No order found with that order number.' });
    return;
  }
  const branch = store.branches.find((b) => b.id === order.branchId);
  const isStaff = req.session?.kind === 'staff';
  const isOwner =
    req.session?.kind === 'customer' &&
    (order.customerId === req.session.userId ||
      order.customerEmail.toLowerCase() === req.session.email.toLowerCase());
  const showFullPii = isStaff || isOwner;

  // Never expose internal buyingPrice or unmasked customer PII on public tracking
  res.json({
    order: {
      ...order,
      customerEmail: showFullPii ? order.customerEmail : maskEmail(order.customerEmail),
      customerPhone: showFullPii ? order.customerPhone : maskPhone(order.customerPhone),
      deliveryAddress: showFullPii ? order.deliveryAddress : maskAddress(order.deliveryAddress),
      deliveryConfirmationCode: showFullPii ? order.deliveryConfirmationCode : '••••',
      branchName: branch?.name ?? 'Online Doorstep Nairobi Hub',
      branchAddress: branch?.address ? `${branch.address}, Nairobi, Kenya` : 'Kilimani, Nairobi, Kenya',
      costOfGoodsSold: undefined,
      items: order.items.map(({ buyingPrice: _omit, ...rest }) => {
        void _omit;
        return rest;
      }),
    },
  });
});

const liveLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  heading: z.number().finite().min(0).max(360).nullable().optional(),
  speedKmh: z.number().finite().min(0).max(180).nullable().optional(),
  accuracyMeters: z.number().finite().min(0).max(50000).nullable().optional(),
  source: z.enum(['device_gps', 'rider_update']).optional().default('rider_update'),
});

app.put('/api/orders/:id/location', (req, res) => {
  if (!req.session || req.session.kind !== 'staff') {
    res.status(401).json({ error: 'Authorized rider or admin sign-in required to update live GPS.' });
    return;
  }
  const store = getStore();
  if (req.session.tv !== store.security.tokenVersion) {
    res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    return;
  }
  const order = store.orders.find((o) => o.id === req.params.id || o.orderNumber.toUpperCase() === req.params.id.toUpperCase());
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const parsed = liveLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid GPS latitude (-90 to 90) and longitude (-180 to 180).' });
    return;
  }
  const nowIso = new Date().toISOString();
  order.liveLocation = {
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    heading: parsed.data.heading ?? null,
    speedKmh: parsed.data.speedKmh ?? null,
    accuracyMeters: parsed.data.accuracyMeters ?? null,
    source: parsed.data.source,
    updatedAt: nowIso,
  };
  const actor = getActor(req);
  addAuditLog(
    actor.name,
    actor.role,
    'ORDER_GPS_UPDATE',
    order.orderNumber,
    `Updated live GPS to ${parsed.data.lat.toFixed(5)}, ${parsed.data.lng.toFixed(5)} (${parsed.data.source})`
  );
  persistStore();
  const branch = store.branches.find((b) => b.id === order.branchId);
  res.json({
    order: {
      ...order,
      branchName: branch?.name ?? 'Online Doorstep Nairobi Hub',
      branchAddress: branch?.address ? `${branch.address}, Nairobi, Kenya` : 'Kilimani, Nairobi, Kenya',
      costOfGoodsSold: undefined,
      items: order.items.map(({ buyingPrice: _omit, ...rest }) => {
        void _omit;
        return rest;
      }),
    },
  });
});

app.delete('/api/orders/:id/location', (req, res) => {
  if (!req.session || req.session.kind !== 'staff') {
    res.status(401).json({ error: 'Authorized rider or admin sign-in required.' });
    return;
  }
  const store = getStore();
  if (req.session.tv !== store.security.tokenVersion) {
    res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    return;
  }
  const order = store.orders.find((o) => o.id === req.params.id || o.orderNumber.toUpperCase() === req.params.id.toUpperCase());
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.liveLocation = null;
  persistStore();
  res.json({ ok: true });
});

app.put('/api/orders/:id/delivery-pin', (req, res) => {
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id || o.orderNumber.toUpperCase() === req.params.id.toUpperCase());
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Provide valid GPS coordinates for drop-off pin.' });
    return;
  }
  order.deliveryCoords = { lat, lng };
  persistStore();
  res.json({ deliveryCoords: order.deliveryCoords });
});

app.get('/api/orders/my', (req, res) => {
  const store = getStore();
  if (req.session?.kind === 'customer') {
    const mine = store.orders.filter(
      (o) => o.customerId === req.session!.userId || o.customerEmail.toLowerCase() === req.session!.email.toLowerCase()
    );
    res.json({ orders: mine });
    return;
  }
  res.status(401).json({ error: 'Sign in to view your personal order history.' });
});

// ---------- SUPPORT TICKETS ----------
app.post('/api/support/tickets', (req, res) => {
  const store = getStore();
  const customerName = String(req.body.customerName || '').trim();
  const customerEmail = String(req.body.customerEmail || '').trim();
  const subject = String(req.body.subject || '').trim();
  const message = String(req.body.message || '').trim();
  if (!customerName || !customerEmail || !subject || message.length < 10) {
    res.status(400).json({ error: 'Please provide your name, email, subject, and message (at least 10 characters).' });
    return;
  }
  const ticket = {
    id: `tkt-${Date.now()}`,
    ticketNumber: `SUP-2026-${101 + store.supportTickets.length}`,
    customerName,
    customerEmail,
    customerPhone: String(req.body.customerPhone || ''),
    orderNumber: req.body.orderNumber ? String(req.body.orderNumber).trim() : undefined,
    category: (req.body.category || 'General') as 'Order Issue' | 'Delivery' | 'Refund Request' | 'Product Enquiry' | 'General',
    subject,
    message,
    status: 'Open' as const,
    createdAt: new Date().toISOString(),
  };
  store.supportTickets.unshift(ticket);
  persistStore();
  res.status(201).json({ ticket });
});

app.get('/api/support/tickets', (req, res) => {
  const store = getStore();
  if (!req.session || req.session.kind !== 'staff' || req.session.tv !== store.security.tokenVersion) {
    res.status(401).json({ error: 'Admin authentication required to view support tickets.' });
    return;
  }
  res.json({ tickets: store.supportTickets });
});

// ---------- SALES PERSON / CASHIER SAFE SUMMARY ----------
app.get('/api/sales/summary', (req, res) => {
  const store = getStore();
  const isStaff = req.session?.kind === 'staff' && req.session.tv === store.security.tokenVersion;
  const branchId = String(req.query.branchId || 'all');
  const filteredOrders =
    branchId && branchId !== 'all'
      ? store.orders.filter((o) => o.branchId === branchId)
      : store.orders;

  // Strip internal buyingPrice/COGS strictly; also mask customer PII for unauthenticated viewers
  const safeOrders = filteredOrders.map((o) => ({
    ...o,
    customerEmail: isStaff ? o.customerEmail : maskEmail(o.customerEmail),
    customerPhone: isStaff ? o.customerPhone : maskPhone(o.customerPhone),
    deliveryAddress: isStaff ? o.deliveryAddress : maskAddress(o.deliveryAddress),
    deliveryConfirmationCode: isStaff ? o.deliveryConfirmationCode : '••••',
    costOfGoodsSold: 0,
    items: o.items.map((item) => ({ ...item, buyingPrice: 0 })),
  }));

  const valid = safeOrders.filter(
    (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded' && o.orderStatus !== 'Returned'
  );
  const posOrders = valid.filter((o) => o.source === 'pos');
  const totalSalesAmount = Math.round(valid.reduce((s, o) => s + o.totalAmount, 0));
  const posSalesAmount = Math.round(posOrders.reduce((s, o) => s + o.totalAmount, 0));
  const itemsSold = valid.reduce((s, o) => s + o.items.reduce((sum, i) => sum + i.quantity, 0), 0);

  const byMethod = { mpesa: 0, cod: 0, bank_transfer: 0, card: 0 };
  for (const o of valid) {
    byMethod[o.paymentMethod] += o.totalAmount;
  }

  res.json({
    metrics: {
      totalSalesAmount,
      posSalesAmount,
      ordersHandled: valid.length,
      posTransactions: posOrders.length,
      itemsSold,
      averageBasket: valid.length > 0 ? Math.round(totalSalesAmount / valid.length) : 0,
      pendingPrepCount: safeOrders.filter((o) =>
        ['Pending', 'Confirmed', 'Payment processing', 'Paid', 'Preparing', 'Packed'].includes(o.orderStatus)
      ).length,
    },
    byMethod,
    branches: store.branches.filter((b) => b.active),
    products: store.products.map(toPublicProduct),
    orders: safeOrders,
  });
});

// ---------- ADMIN SECURITY & PASSWORD GATE ----------
const MAX_FAILED_ADMIN_ATTEMPTS = 5;
const ADMIN_LOCKOUT_MS = 15 * 60_000;

function isAdminLockedOut(store: ReturnType<typeof getStore>): boolean {
  if (!store.security.lockedUntil) return false;
  const until = new Date(store.security.lockedUntil).getTime();
  if (!Number.isFinite(until) || until <= Date.now()) {
    store.security.lockedUntil = null;
    store.security.failedLoginAttempts = 0;
    return false;
  }
  return true;
}

function getAdminAuthStatus(req: Request) {
  const store = getStore();
  const envPass = getEnvAdminPassword();
  const hasStoredHash = Boolean(store.security.adminPasswordHash);
  const locked = isAdminLockedOut(store);
  const source: 'env' | 'stored' | 'none' = envPass ? 'env' : hasStoredHash ? 'stored' : 'none';
  const isStaffValid =
    req.session?.kind === 'staff' &&
    req.session.tv === store.security.tokenVersion;

  return {
    configured: source !== 'none',
    needsSetup: source === 'none',
    source,
    sessionTimeoutMinutes: store.security.sessionTimeoutMinutes,
    lockedUntil: locked ? store.security.lockedUntil : null,
    authenticated: isStaffValid,
    user: isStaffValid
      ? {
          id: req.session!.userId,
          email: req.session!.email,
          fullName: req.session!.fullName,
          role: req.session!.role,
        }
      : null,
    dataProtection: {
      passwordHashing: 'scrypt (N=16384, random 128-bit salt)',
      sessionMode: 'Memory-only signed Bearer token (HMAC-SHA256)',
      fieldEncryptionAtRest: Boolean(getDataEncryptionKey()),
      storeFilePermissions: '0600 (owner read/write only)',
      csvFormulaGuard: true,
      bruteForceProtection: '5 attempts / 15-minute lockout + IP rate limit',
      emailOtpMode: getEmailOtpProviderMode(),
    },
  };
}

function recordFailedAdminLogin(store: ReturnType<typeof getStore>, emailLabel: string) {
  store.security.failedLoginAttempts = (store.security.failedLoginAttempts || 0) + 1;
  if (store.security.failedLoginAttempts >= MAX_FAILED_ADMIN_ATTEMPTS) {
    store.security.lockedUntil = new Date(Date.now() + ADMIN_LOCKOUT_MS).toISOString();
    addAuditLog(emailLabel, 'Security', 'ADMIN_LOCKOUT', 'Admin Dashboard', `Locked for 15 minutes after ${store.security.failedLoginAttempts} failed password attempts.`);
  } else {
    addAuditLog(emailLabel, 'Security', 'ADMIN_LOGIN_FAILED', 'Admin Dashboard', `Failed admin password attempt (${store.security.failedLoginAttempts}/${MAX_FAILED_ADMIN_ATTEMPTS}).`);
  }
  persistStore();
}

function issueAdminToken(store: ReturnType<typeof getStore>, email: string, fullName: string, userId: string, role: StaffRole): string {
  return signSessionToken(
    { userId, email, fullName, kind: 'staff', role },
    {
      tokenVersion: store.security.tokenVersion,
      ttlMs: store.security.sessionTimeoutMinutes * 60_000,
    }
  );
}

/** Sends the refusal itself and returns false when the second step is missing or wrong. */
function passSecondFactor(req: Request, res: Response, userId: string): boolean {
  const result = checkSecondFactor(userId, req.body?.code);
  if (result === 'ok') return true;
  if (result === 'invalid') recordFailedAdminLogin(getStore(), userId);
  res.status(401).json({
    error: result === 'required' ? 'Enter the 6-digit code from your authenticator app.' : 'That code did not match.',
    code: 'TOTP_REQUIRED',
  });
  return false;
}

app.get('/api/admin/security/status', (req, res) => {
  res.json(getAdminAuthStatus(req));
});

app.post('/api/admin/security/setup', adminAuthRateLimit, (req, res) => {
  const store = getStore();
  if (getEnvAdminPassword()) {
    res.status(409).json({
      error: 'Admin password is managed by the ADMIN_DASHBOARD_PASSWORD environment secret.',
    });
    return;
  }
  if (store.security.adminPasswordHash) {
    res.status(409).json({
      error: 'Admin password is already configured. Sign in or change it inside Security & Password.',
    });
    return;
  }
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirmPassword || password);
  const email = String(req.body?.email || 'admin@doorstep.co.ke').trim().toLowerCase();

  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }
  const check = evaluatePasswordStrength(password);
  if (!check.valid) {
    res.status(400).json({ error: check.errors[0] || 'Choose a stronger password.' });
    return;
  }

  store.security.adminPasswordHash = hashPassword(password);
  store.security.adminEmail = email;
  store.security.adminClaimedAt = new Date().toISOString();
  store.security.updatedAt = new Date().toISOString();
  store.security.failedLoginAttempts = 0;
  store.security.lockedUntil = null;
  store.security.tokenVersion += 1;

  // Bind claimed hash to primary Super Administrator record if present
  const primaryAdmin = store.staff.find((s) => s.role === 'Super Administrator');
  const adminUser = primaryAdmin ?? {
    id: 'stf-admin',
    fullName: 'Store Administrator',
    email,
    role: 'Super Administrator' as StaffRole,
  };
  if (primaryAdmin) {
    primaryAdmin.passwordHash = store.security.adminPasswordHash;
    primaryAdmin.lastActiveAt = new Date().toISOString();
  }

  addAuditLog(adminUser.fullName, 'Super Administrator', 'ADMIN_PASSWORD_CLAIMED', 'Admin Dashboard', 'Initial strong admin password configured and first-run setup locked.');
  persistStore();

  const token = issueAdminToken(store, adminUser.email, adminUser.fullName, adminUser.id, adminUser.role);
  res.status(201).json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
});

app.post('/api/admin/security/login', adminAuthRateLimit, (req, res) => {
  const store = getStore();
  if (isAdminLockedOut(store)) {
    res.status(423).json({
      error: 'Admin Dashboard is temporarily locked due to repeated failed attempts.',
      lockedUntil: store.security.lockedUntil,
    });
    return;
  }
  const password = String(req.body?.password || '');
  const emailInput = String(req.body?.email || '').trim().toLowerCase();
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const envPass = getEnvAdminPassword();
  const primaryAdmin = store.staff.find((s) => s.role === 'Super Administrator');

  // 1. Env override always takes precedence
  if (envPass) {
    if (verifyEnvSecret(password, envPass)) {
      if (!passSecondFactor(req, res, primaryAdmin?.id || 'stf-admin')) return;
      store.security.failedLoginAttempts = 0;
      store.security.lockedUntil = null;
      const userId = primaryAdmin?.id || 'stf-admin';
      const email = emailInput || primaryAdmin?.email || 'admin@doorstep.co.ke';
      const fullName = primaryAdmin?.fullName || 'Store Administrator';
      addAuditLog(fullName, 'Super Administrator', 'ADMIN_LOGIN_SUCCESS', 'Admin Dashboard', 'Signed in with environment-managed admin password.');
      persistStore();
      const token = issueAdminToken(store, email, fullName, userId, 'Super Administrator');
      res.json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
      return;
    }
    recordFailedAdminLogin(store, emailInput || 'unknown');
    res.status(401).json({ error: 'Invalid admin password.', lockedUntil: store.security.lockedUntil });
    return;
  }

  // 2. Stored claimed Admin Dashboard password
  if (store.security.adminPasswordHash && verifyPassword(password, store.security.adminPasswordHash)) {
    if (!passSecondFactor(req, res, primaryAdmin?.id || 'stf-admin')) return;
    store.security.failedLoginAttempts = 0;
    store.security.lockedUntil = null;
    const userId = primaryAdmin?.id || 'stf-admin';
    const email = store.security.adminEmail || primaryAdmin?.email || 'admin@doorstep.co.ke';
    const fullName = primaryAdmin?.fullName || 'Store Administrator';
    if (primaryAdmin) primaryAdmin.lastActiveAt = new Date().toISOString();
    addAuditLog(fullName, 'Super Administrator', 'ADMIN_LOGIN_SUCCESS', 'Admin Dashboard', 'Signed in with Admin Dashboard password.');
    persistStore();
    const token = issueAdminToken(store, email, fullName, userId, 'Super Administrator');
    res.json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
    return;
  }

  // 3. Optional individual active staff account login when email is provided
  if (emailInput) {
    const staff = store.staff.find((s) => s.email.toLowerCase() === emailInput && s.active && s.passwordHash);
    if (staff && verifyPassword(password, staff.passwordHash)) {
      if (!passSecondFactor(req, res, staff.id)) return;
      store.security.failedLoginAttempts = 0;
      store.security.lockedUntil = null;
      staff.lastActiveAt = new Date().toISOString();
      addAuditLog(staff.fullName, staff.role, 'ADMIN_LOGIN_SUCCESS', 'Admin Dashboard', `Signed in as ${staff.email}.`);
      persistStore();
      const token = issueAdminToken(store, staff.email, staff.fullName, staff.id, staff.role);
      res.json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
      return;
    }
  }

  recordFailedAdminLogin(store, emailInput || 'admin');
  res.status(401).json({
    error: store.security.lockedUntil
      ? 'Too many failed attempts. Admin Dashboard locked for 15 minutes.'
      : `Invalid admin password (${store.security.failedLoginAttempts}/${MAX_FAILED_ADMIN_ATTEMPTS} attempts used).`,
    lockedUntil: store.security.lockedUntil,
  });
});

// Strict authentication gate for ALL remaining /api/admin/* endpoints
const ADMIN_PUBLIC_PATHS = new Set(['/security/status', '/security/setup', '/security/login']);
app.use('/api/admin', (req: Request, res: Response, next: NextFunction) => {
  if (ADMIN_PUBLIC_PATHS.has(req.path)) {
    next();
    return;
  }
  const store = getStore();
  if (!req.session) {
    res.status(401).json({
      error: 'Admin password sign-in required.',
      code: 'ADMIN_AUTH_REQUIRED',
    });
    return;
  }
  if (req.session.kind !== 'staff') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  if (req.session.tv !== store.security.tokenVersion) {
    res.status(401).json({
      error: 'Your session has been revoked or expired. Please sign in again.',
      code: 'ADMIN_AUTH_REQUIRED',
    });
    return;
  }
  const matchedStaff = store.staff.find((s) => s.id === req.session!.userId);
  if (matchedStaff && !matchedStaff.active) {
    res.status(403).json({ error: 'Staff account is suspended.' });
    return;
  }
  next();
});

registerMarketingRoutes(app, createRateLimiter('sms', 10, 15 * 60_000));
registerSecurityRoutes(app, {
  rateLimit: createRateLimiter('admin-2fa', 15, 15 * 60_000),
  issueToken: (s) => issueAdminToken(getStore(), s.email, s.fullName, s.userId, s.role as StaffRole),
});
registerStudioRoutes(app, {
  ai,
  rateLimit: createRateLimiter('studio', 30, 15 * 60_000),
  canManage: (role) => hasPermission(role, 'products.manage'),
});

app.post('/api/admin/security/logout', (req, res) => {
  const actor = getActor(req);
  addAuditLog(actor.name, actor.role, 'ADMIN_LOGOUT', 'Admin Dashboard', 'Admin session signed out and locked.');
  persistStore();
  res.json({ ok: true });
});

app.post('/api/admin/security/change-password', adminAuthRateLimit, (req, res) => {
  const store = getStore();
  if (getEnvAdminPassword()) {
    res.status(409).json({
      error: 'This password is controlled by ADMIN_DASHBOARD_PASSWORD in your environment secrets. Update it there to rotate.',
    });
    return;
  }
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!store.security.adminPasswordHash || !verifyPassword(currentPassword, store.security.adminPasswordHash)) {
    res.status(401).json({ error: 'Current admin password is incorrect.' });
    return;
  }
  const check = evaluatePasswordStrength(newPassword);
  if (!check.valid) {
    res.status(400).json({ error: check.errors[0] || 'Choose a stronger new password.' });
    return;
  }
  store.security.adminPasswordHash = hashPassword(newPassword);
  store.security.updatedAt = new Date().toISOString();
  store.security.tokenVersion += 1;
  const primaryAdmin = store.staff.find((s) => s.role === 'Super Administrator');
  if (primaryAdmin) primaryAdmin.passwordHash = store.security.adminPasswordHash;

  const actor = getActor(req);
  addAuditLog(actor.name, actor.role, 'ADMIN_PASSWORD_CHANGED', 'Admin Dashboard', 'Admin password rotated and all prior sessions revoked.');
  persistStore();

  const token = issueAdminToken(
    store,
    req.session!.email,
    req.session!.fullName,
    req.session!.userId,
    req.session!.role as StaffRole
  );
  res.json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
});

app.put('/api/admin/security/settings', (req, res) => {
  const store = getStore();
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Super Administrator role required.' });
    return;
  }
  const timeout = Number(req.body?.sessionTimeoutMinutes);
  if (!Number.isFinite(timeout) || timeout < 15 || timeout > 480) {
    res.status(400).json({ error: 'Session timeout must be between 15 and 480 minutes.' });
    return;
  }
  store.security.sessionTimeoutMinutes = Math.round(timeout);
  store.security.updatedAt = new Date().toISOString();
  addAuditLog(actor.name, actor.role, 'SECURITY_SETTINGS_UPDATED', 'Admin Dashboard', `Session auto-lock set to ${store.security.sessionTimeoutMinutes} minutes.`);
  persistStore();
  res.json({ status: getAdminAuthStatus(req) });
});

app.post('/api/admin/security/revoke-sessions', (req, res) => {
  const store = getStore();
  const actor = getActor(req);
  store.security.tokenVersion += 1;
  addAuditLog(actor.name, actor.role, 'ADMIN_SESSIONS_REVOKED', 'Admin Dashboard', 'Revoked all previously issued admin and staff session tokens.');
  persistStore();
  const token = issueAdminToken(
    store,
    req.session!.email,
    req.session!.fullName,
    req.session!.userId,
    req.session!.role as StaffRole
  );
  res.json({ token, status: getAdminAuthStatus(Object.assign(req, { session: verifySessionToken(token) })) });
});

// Strict authenticated staff actor helper (no unauthenticated admin fallback)
function getActor(req: Request): { name: string; role: StaffRole } {
  if (req.session?.kind === 'staff') {
    return { name: req.session.fullName, role: req.session.role as StaffRole };
  }
  throw new Error('Unauthorized admin actor lookup');
}

app.get('/api/admin/overview', (req, res) => {
  const store = getStore();
  const days = Number(req.query.days || 0);
  const filteredOrders =
    days > 0
      ? store.orders.filter((o) => Date.now() - new Date(o.createdAt).getTime() <= days * 86400_000)
      : store.orders;
  const filteredExpenses =
    days > 0
      ? store.expenses.filter((e) => Date.now() - new Date(e.date).getTime() <= days * 86400_000)
      : store.expenses;

  const finance = calculateFinancialSummary(filteredOrders, filteredExpenses);
  const inventoryValue = Math.round(
    store.products.reduce((s, p) => s + p.buyingPrice * p.availableQuantity, 0)
  );
  const lowStockProducts = store.products.filter((p) => p.availableQuantity <= p.minStockLevel);

  // Category revenue breakdown
  const catMap = new Map<string, number>();
  const prodLookup = new Map(store.products.map((p) => [p.id, p]));
  for (const o of filteredOrders) {
    if (o.orderStatus === 'Cancelled') continue;
    for (const item of o.items) {
      const catName = prodLookup.get(item.productId)?.categoryName ?? 'Other';
      catMap.set(catName, (catMap.get(catName) ?? 0) + item.lineTotal);
    }
  }
  const topCategories = Array.from(catMap.entries())
    .map(([name, revenue]) => ({ name, revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Daily revenue series
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
    dailyMap.set(d, { date: d.slice(5), revenue: 0, orders: 0 });
  }
  for (const o of store.orders) {
    if (o.orderStatus === 'Cancelled') continue;
    const d = o.createdAt.slice(0, 10);
    const entry = dailyMap.get(d);
    if (entry) {
      entry.revenue += o.totalAmount;
      entry.orders += 1;
    }
  }

  // Payment method breakdown
  const paymentSummary = { mpesa: 0, cod: 0, bank_transfer: 0, card: 0 };
  for (const p of store.payments) {
    if (p.status !== 'Failed' && p.status !== 'Cancelled') {
      paymentSummary[p.method] += p.amount;
    }
  }

  res.json({
    finance,
    counts: {
      totalOrders: filteredOrders.length,
      pendingOrders: filteredOrders.filter((o) => ['Pending', 'Confirmed', 'Payment processing', 'Preparing'].includes(o.orderStatus)).length,
      completedOrders: filteredOrders.filter((o) => o.orderStatus === 'Delivered').length,
      cancelledOrders: filteredOrders.filter((o) => o.orderStatus === 'Cancelled').length,
      totalCustomers: store.customers.length,
      totalProducts: store.products.length,
      lowStockCount: lowStockProducts.length,
      inventoryValue,
    },
    lowStockProducts,
    topCategories,
    revenueTrend: Array.from(dailyMap.values()),
    paymentSummary,
    demoCleared: store.demoCleared,
  });
});

app.get('/api/admin/bootstrap', (_req, res) => {
  const store = getStore();
  res.json({
    categories: store.categories,
    products: store.products,
    orders: store.orders,
    payments: store.payments,
    suppliers: store.suppliers,
    stockMovements: store.stockMovements,
    branches: store.branches,
    zones: store.zones,
    locations: store.locations,
    riders: store.riders,
    promotions: store.promotions,
    staff: store.staff.map(sanitizeStaff),
    customers: store.customers.map(sanitizeCustomer),
    supportTickets: store.supportTickets,
    expenses: store.expenses,
    bankAccounts: store.bankAccounts,
    auditLogs: store.auditLogs,
    mpesaConfigured: getMpesaStatusSummary().configured,
    mpesaStatus: getMpesaStatusSummary(),
    emailStatus: getEmailStatusSummary(),
  });
});

app.post('/api/admin/products', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can add new products or set prices.' });
    return;
  }
  const store = getStore();
  const cat = store.categories.find((c) => c.id === req.body.categoryId) ?? store.categories[0];
  const name = String(req.body.name || '').trim();
  const sellingPrice = Number(req.body.sellingPrice);
  const buyingPrice = req.body.buyingPrice !== undefined && req.body.buyingPrice !== ''
    ? Number(req.body.buyingPrice)
    : Math.round(sellingPrice * 0.7);
  if (!name || !Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    res.status(400).json({ error: 'Valid product name and selling price (KES) are required.' });
    return;
  }
  if (!Number.isFinite(buyingPrice) || buyingPrice < 0) {
    res.status(400).json({ error: 'Cost price must be zero or greater.' });
    return;
  }
  let discountedPrice: number | null = null;
  if (req.body.discountedPrice !== undefined && req.body.discountedPrice !== null && req.body.discountedPrice !== '') {
    const disc = Number(req.body.discountedPrice);
    if (!Number.isFinite(disc) || disc <= 0 || disc >= sellingPrice) {
      res.status(400).json({ error: 'Discount price must be greater than 0 and lower than the selling price.' });
      return;
    }
    discountedPrice = disc;
  }
  const rawBarcode = String(req.body.barcode || '').trim();
  const barcode = rawBarcode
    ? normalizeBarcode(rawBarcode)
    : `6161100${Math.floor(100000 + Math.random() * 899999)}`;
  if (!barcode) {
    res.status(400).json({ error: 'Barcode must be 4–32 letters, numbers, or hyphens.' });
    return;
  }
  if (store.products.some((p) => p.barcode.toUpperCase() === barcode.toUpperCase())) {
    res.status(409).json({ error: `Duplicate barcode ${barcode} already registered.` });
    return;
  }
  const requestedSku = String(req.body.sku || '').trim().toUpperCase();
  const sku = requestedSku || generateSku(cat.slug, store.products.length + 1);
  if (requestedSku && store.products.some((p) => p.sku.toUpperCase() === requestedSku)) {
    res.status(409).json({ error: `Duplicate SKU ${requestedSku} already registered.` });
    return;
  }
  const candidateImage = typeof req.body.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const safeImageUrl =
    candidateImage && isValidImageUrlOrDataUrl(candidateImage)
      ? candidateImage
      : cat.imageUrl || IMG_PANTRY;

  const branchId = store.branches.some((b) => b.id === req.body.branchId)
    ? String(req.body.branchId)
    : store.branches[0]?.id || 'br-nbo-kil';

  const branchStock: Record<string, number> = {};
  if (req.body.branchStock && typeof req.body.branchStock === 'object' && !Array.isArray(req.body.branchStock)) {
    for (const b of store.branches) {
      const val = Number((req.body.branchStock as Record<string, unknown>)[b.id] ?? 0);
      branchStock[b.id] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    }
  }
  const hasExplicitBranchTotals = Object.keys(branchStock).length > 0 && Object.values(branchStock).some((v) => v > 0);
  const stock = hasExplicitBranchTotals
    ? Object.values(branchStock).reduce((sum, v) => sum + v, 0)
    : Math.max(0, Math.floor(Number(req.body.availableQuantity || 0)));
  if (!hasExplicitBranchTotals) {
    for (const b of store.branches) {
      branchStock[b.id] = b.id === branchId ? stock : 0;
    }
  }

  const supplierObj = req.body.supplierId
    ? store.suppliers.find((s) => s.id === req.body.supplierId)
    : undefined;
  const supplierName = supplierObj?.name || (typeof req.body.supplierName === 'string' ? req.body.supplierName.trim() : '') || 'General Supplier';
  const rawExpiry = typeof req.body.expiryDate === 'string' ? req.body.expiryDate.trim() : '';
  const expiryDate = rawExpiry && /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry) ? rawExpiry : null;

  const requestedStatus = String(req.body.status || '');
  const status: 'active' | 'out_of_stock' | 'draft' =
    requestedStatus === 'draft'
      ? 'draft'
      : requestedStatus === 'out_of_stock' || stock === 0
      ? 'out_of_stock'
      : 'active';

  const product = {
    id: `prod-${Date.now()}`,
    sku,
    barcode,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    description: String(req.body.description || 'Quality supermarket product.').trim(),
    imageUrl: safeImageUrl,
    categoryId: cat.id,
    categoryName: cat.name,
    categorySlug: cat.slug,
    subcategory: String(req.body.subcategory || cat.name).trim(),
    brand: String(req.body.brand || 'Doorstep Select').trim(),
    buyingPrice,
    sellingPrice,
    discountedPrice,
    availableQuantity: stock,
    minStockLevel: Math.max(1, Math.floor(Number(req.body.minStockLevel || 10))),
    unit: String(req.body.unit || '1 Unit').trim(),
    weight: String(req.body.weight || req.body.unit || '500g').trim(),
    expiryDate,
    supplierId: supplierObj?.id || (typeof req.body.supplierId === 'string' && req.body.supplierId.trim() ? req.body.supplierId.trim() : undefined),
    supplierName,
    branchId,
    status,
    featured: Boolean(req.body.featured),
    bestSeller: Boolean(req.body.bestSeller),
    newArrival: true,
    trending: false,
    variations: [{ id: `v-${Date.now()}`, label: String(req.body.unit || '1 Unit').trim(), priceDelta: 0, stock, skuSuffix: 'STD' }],
    branchStock,
    rating: 4.5,
    reviewCount: 0,
    isDemoData: false,
  };
  store.products.unshift(product);
  addAuditLog(actor.name, actor.role, 'PRODUCT_CREATE', product.sku, `Added ${product.name} (${product.status}) at KSh ${product.sellingPrice}`);
  persistStore();
  res.status(201).json({ product });
});

const analyzeImageSchema = z.object({
  imageDataUrl: z.string().min(40).max(4_500_000),
  barcode: z.string().max(40).optional(),
});

app.post('/api/admin/products/analyze-image', async (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can add products via barcode/photo intake.' });
    return;
  }
  const parsed = analyzeImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid captured or uploaded commodity image.' });
    return;
  }
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    parsed.data.imageDataUrl.trim()
  );
  if (!match) {
    res.status(400).json({ error: 'Image must be a base64 JPEG, PNG, or WebP photo.' });
    return;
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2];
  const store = getStore();
  const categorySlugs = store.categories.map((c) => `${c.slug} (${c.name})`).join(', ');
  const barcodeHint = parsed.data.barcode ? `Scanned barcode: ${parsed.data.barcode}.` : 'No barcode provided yet.';

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Image analysis is not configured on the server. Please fill in the product details manually.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a supermarket catalogue assistant in Kenya. Inspect the attached commodity photo and extract accurate retail catalogue details in Kenyan shillings (KES). If the packaging shows a barcode number, include it in detectedBarcode; otherwise keep the provided barcode or return an empty string. Choose the closest categorySlug strictly from the provided list.',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: `${barcodeHint} Available category slugs: ${categorySlugs}. Identify the commodity, brand, unit/pack size, weight, concise customer-facing description (1–2 sentences), and realistic Kenyan supermarket estimated buying and selling prices in KES.`,
        },
      ],
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            brand: { type: 'string' },
            categorySlug: { type: 'string' },
            unit: { type: 'string' },
            weight: { type: 'string' },
            description: { type: 'string' },
            suggestedBuyingPrice: { type: 'number' },
            suggestedSellingPrice: { type: 'number' },
            detectedBarcode: { type: 'string' },
          },
          required: [
            'name',
            'brand',
            'categorySlug',
            'unit',
            'weight',
            'description',
            'suggestedBuyingPrice',
            'suggestedSellingPrice',
            'detectedBarcode',
          ],
        },
      },
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Could not read details from the photo. Please enter them manually.' });
      return;
    }
    const analysis = JSON.parse(text);
    res.json({ analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Image analysis request failed.';
    res.status(502).json({ error: `Unable to analyze photo right now: ${message}` });
  }
});

app.put('/api/admin/products/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'products.manage')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const p = store.products.find((x) => x.id === req.params.id);
  if (!p) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (typeof req.body.name === 'string' && req.body.name.trim()) p.name = req.body.name.trim();
  if (typeof req.body.brand === 'string' && req.body.brand.trim()) p.brand = req.body.brand.trim();
  if (typeof req.body.subcategory === 'string' && req.body.subcategory.trim()) p.subcategory = req.body.subcategory.trim();
  if (typeof req.body.unit === 'string' && req.body.unit.trim()) p.unit = req.body.unit.trim();
  if (typeof req.body.weight === 'string' && req.body.weight.trim()) p.weight = req.body.weight.trim();
  if (typeof req.body.description === 'string' && req.body.description.trim()) p.description = req.body.description.trim();

  if (typeof req.body.sku === 'string' && req.body.sku.trim()) {
    const nextSku = req.body.sku.trim().toUpperCase();
    if (nextSku !== p.sku.toUpperCase() && store.products.some((x) => x.id !== p.id && x.sku.toUpperCase() === nextSku)) {
      res.status(409).json({ error: `Duplicate SKU ${nextSku} already registered.` });
      return;
    }
    p.sku = nextSku;
  }

  if (typeof req.body.barcode === 'string' && req.body.barcode.trim()) {
    const nextBarcode = normalizeBarcode(req.body.barcode.trim());
    if (!nextBarcode) {
      res.status(400).json({ error: 'Barcode must be 4–32 letters, numbers, or hyphens.' });
      return;
    }
    if (nextBarcode.toUpperCase() !== p.barcode.toUpperCase() && store.products.some((x) => x.id !== p.id && x.barcode.toUpperCase() === nextBarcode.toUpperCase())) {
      res.status(409).json({ error: `Duplicate barcode ${nextBarcode} already registered.` });
      return;
    }
    p.barcode = nextBarcode;
  }

  if (typeof req.body.categoryId === 'string') {
    const matchedCat = store.categories.find((c) => c.id === req.body.categoryId);
    if (matchedCat) {
      p.categoryId = matchedCat.id;
      p.categoryName = matchedCat.name;
      p.categorySlug = matchedCat.slug;
    }
  }
  if (typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim() && isValidImageUrlOrDataUrl(req.body.imageUrl.trim())) {
    p.imageUrl = req.body.imageUrl.trim();
  }
  if (typeof req.body.minStockLevel === 'number' && req.body.minStockLevel >= 1) {
    p.minStockLevel = Math.floor(req.body.minStockLevel);
  }
  const wantsPriceChange =
    (typeof req.body.sellingPrice === 'number' && Number.isFinite(req.body.sellingPrice) && req.body.sellingPrice !== p.sellingPrice) ||
    (req.body.discountedPrice !== undefined &&
      ((req.body.discountedPrice === null || req.body.discountedPrice === '' || req.body.discountedPrice === 0)
        ? p.discountedPrice !== null
        : Number(req.body.discountedPrice) !== p.discountedPrice)) ||
    (typeof req.body.buyingPrice === 'number' && Number.isFinite(req.body.buyingPrice) && req.body.buyingPrice !== p.buyingPrice);
  if (wantsPriceChange && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can modify product prices.' });
    return;
  }
  const nextSellingPrice =
    typeof req.body.sellingPrice === 'number' && Number.isFinite(req.body.sellingPrice) && req.body.sellingPrice > 0
      ? req.body.sellingPrice
      : p.sellingPrice;
  if (req.body.discountedPrice !== undefined) {
    if (req.body.discountedPrice === null || req.body.discountedPrice === '' || req.body.discountedPrice === 0) {
      p.discountedPrice = null;
    } else {
      const disc = Number(req.body.discountedPrice);
      if (!Number.isFinite(disc) || disc <= 0 || disc >= nextSellingPrice) {
        res.status(400).json({ error: 'Discount price must be greater than 0 and lower than the selling price.' });
        return;
      }
      p.discountedPrice = disc;
    }
  }
  p.sellingPrice = nextSellingPrice;
  if (p.discountedPrice !== null && p.discountedPrice >= p.sellingPrice) {
    p.discountedPrice = null;
  }

  if (typeof req.body.buyingPrice === 'number' && req.body.buyingPrice >= 0 && hasPermission(actor.role, 'admin.all')) {
    p.buyingPrice = req.body.buyingPrice;
  }

  if (req.body.supplierId !== undefined || req.body.supplierName !== undefined) {
    const sup = req.body.supplierId ? store.suppliers.find((s) => s.id === req.body.supplierId) : undefined;
    if (sup) {
      p.supplierId = sup.id;
      p.supplierName = sup.name;
    } else if (typeof req.body.supplierName === 'string' && req.body.supplierName.trim()) {
      p.supplierId = typeof req.body.supplierId === 'string' && req.body.supplierId.trim() ? req.body.supplierId.trim() : undefined;
      p.supplierName = req.body.supplierName.trim();
    }
  }

  if (req.body.expiryDate !== undefined) {
    const rawExp = typeof req.body.expiryDate === 'string' ? req.body.expiryDate.trim() : '';
    p.expiryDate = rawExp && /^\d{4}-\d{2}-\d{2}$/.test(rawExp) ? rawExp : null;
  }

  if (typeof req.body.branchId === 'string' && store.branches.some((b) => b.id === req.body.branchId)) {
    p.branchId = req.body.branchId;
  }

  if (req.body.branchStock && typeof req.body.branchStock === 'object' && !Array.isArray(req.body.branchStock)) {
    const nextBranchStock: Record<string, number> = { ...p.branchStock };
    for (const b of store.branches) {
      if (b.id in (req.body.branchStock as Record<string, unknown>)) {
        const val = Number((req.body.branchStock as Record<string, unknown>)[b.id] ?? 0);
        nextBranchStock[b.id] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
      }
    }
    p.branchStock = nextBranchStock;
    p.availableQuantity = Object.values(nextBranchStock).reduce((sum, v) => sum + v, 0);
  } else if (typeof req.body.availableQuantity === 'number' && Number.isFinite(req.body.availableQuantity)) {
    const nextQty = Math.max(0, Math.floor(req.body.availableQuantity));
    const targetBranch = p.branchId || store.branches[0]?.id || 'br-nbo-kil';
    const delta = nextQty - p.availableQuantity;
    p.availableQuantity = nextQty;
    p.branchStock[targetBranch] = Math.max(0, (p.branchStock[targetBranch] ?? 0) + delta);
  }

  if (req.body.status === 'draft' || req.body.status === 'out_of_stock' || req.body.status === 'active') {
    p.status = req.body.status === 'active' && p.availableQuantity === 0 ? 'out_of_stock' : req.body.status;
  } else if (p.status !== 'draft') {
    p.status = p.availableQuantity === 0 ? 'out_of_stock' : 'active';
  }

  if (typeof req.body.featured === 'boolean') p.featured = req.body.featured;
  if (typeof req.body.bestSeller === 'boolean') p.bestSeller = req.body.bestSeller;
  if (typeof req.body.newArrival === 'boolean') p.newArrival = req.body.newArrival;
  if (typeof req.body.trending === 'boolean') p.trending = req.body.trending;
  addAuditLog(actor.name, actor.role, 'PRODUCT_UPDATE', p.sku, `Updated ${p.name} (${p.status})`);
  persistStore();
  res.json({ product: p });
});

app.delete('/api/admin/products/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can delete products.' });
    return;
  }
  const store = getStore();
  const idx = store.products.findIndex((x) => x.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const [removed] = store.products.splice(idx, 1);
  // Clean up stale wishlist references for all customers
  for (const c of store.customers) {
    if (Array.isArray(c.wishlistIds) && c.wishlistIds.includes(removed.id)) {
      c.wishlistIds = c.wishlistIds.filter((wid) => wid !== removed.id);
    }
  }
  addAuditLog(
    actor.name,
    actor.role,
    'PRODUCT_DELETE',
    removed.sku,
    `Deleted "${removed.name}" (Sell: KSh ${removed.sellingPrice})`
  );
  persistStore();
  res.json({ deletedId: removed.id, sku: removed.sku, name: removed.name });
});

app.post('/api/admin/products/bulk-update', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can perform bulk catalogue edits.' });
    return;
  }
  const ids = Array.isArray(req.body?.ids)
    ? req.body.ids.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const action = String(req.body?.action || '');
  if (ids.length === 0) {
    res.status(400).json({ error: 'Select at least one product to update.' });
    return;
  }
  const store = getStore();
  const idSet = new Set(ids);
  let affected = 0;

  if (action === 'delete') {
    const before = store.products.length;
    const removedIds = new Set(store.products.filter((p) => idSet.has(p.id)).map((p) => p.id));
    store.products = store.products.filter((p) => !idSet.has(p.id));
    for (const c of store.customers) {
      if (Array.isArray(c.wishlistIds)) {
        c.wishlistIds = c.wishlistIds.filter((wid) => !removedIds.has(wid));
      }
    }
    affected = before - store.products.length;
  } else if (action === 'set_status') {
    const nextStatus = req.body?.status;
    if (nextStatus !== 'active' && nextStatus !== 'draft' && nextStatus !== 'out_of_stock') {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }
    for (const p of store.products) {
      if (!idSet.has(p.id)) continue;
      p.status = nextStatus === 'active' && p.availableQuantity === 0 ? 'out_of_stock' : nextStatus;
      affected++;
    }
  } else if (action === 'set_category') {
    const cat = store.categories.find((c) => c.id === req.body?.categoryId);
    if (!cat) {
      res.status(400).json({ error: 'Select a valid category.' });
      return;
    }
    for (const p of store.products) {
      if (!idSet.has(p.id)) continue;
      p.categoryId = cat.id;
      p.categoryName = cat.name;
      p.categorySlug = cat.slug;
      affected++;
    }
  } else if (action === 'adjust_price_percent') {
    const pct = Number(req.body?.percent);
    if (!Number.isFinite(pct) || pct < -80 || pct > 200 || pct === 0) {
      res.status(400).json({ error: 'Percentage adjustment must be between -80% and +200%.' });
      return;
    }
    const factor = 1 + pct / 100;
    for (const p of store.products) {
      if (!idSet.has(p.id)) continue;
      p.sellingPrice = Math.max(1, Math.round(p.sellingPrice * factor));
      if (p.discountedPrice !== null) {
        const nextDisc = Math.round(p.discountedPrice * factor);
        p.discountedPrice = nextDisc > 0 && nextDisc < p.sellingPrice ? nextDisc : null;
      }
      affected++;
    }
  } else if (action === 'set_flag') {
    const rawFlag = req.body?.flag;
    const enabled = Boolean(req.body?.enabled);
    if (
      rawFlag !== 'featured' &&
      rawFlag !== 'bestSeller' &&
      rawFlag !== 'newArrival' &&
      rawFlag !== 'trending'
    ) {
      res.status(400).json({ error: 'Invalid merchandising flag.' });
      return;
    }
    const flag: 'featured' | 'bestSeller' | 'newArrival' | 'trending' = rawFlag;
    for (const p of store.products) {
      if (!idSet.has(p.id)) continue;
      p[flag] = enabled;
      affected++;
    }
  } else {
    res.status(400).json({ error: 'Unsupported bulk action.' });
    return;
  }

  addAuditLog(actor.name, actor.role, 'BULK_CATALOGUE_UPDATE', `${action}`, `Updated ${affected} product(s) via ${action}`);
  persistStore();
  res.json({ affected, action });
});

app.post('/api/admin/products/bulk-csv', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can bulk import products and prices.' });
    return;
  }
  const csv = String(req.body.csv || '').trim();
  const { rows } = parseCatalogueCsv(csv);
  if (rows.length === 0) {
    res.status(400).json({ error: 'CSV must include header row and at least one valid product row.' });
    return;
  }
  const store = getStore();
  let added = 0;
  let updated = 0;
  let skipped = 0;
  const defaultBranch = store.branches[0]?.id || 'br-nbo-kil';

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    // Upsert match order: SKU -> Barcode -> exact Name (case-insensitive)
    const existing =
      (row.sku ? store.products.find((p) => p.sku.toLowerCase() === row.sku!.toLowerCase()) : undefined) ||
      (row.barcode ? store.products.find((p) => p.barcode.toLowerCase() === row.barcode!.toLowerCase()) : undefined) ||
      (row.name ? store.products.find((p) => p.name.toLowerCase() === row.name!.toLowerCase()) : undefined);

    if (existing) {
      if (row.name) existing.name = row.name;
      if (row.brand) existing.brand = row.brand;
      if (row.unit) existing.unit = row.unit;
      if (row.weight) existing.weight = row.weight;
      if (row.description) existing.description = row.description;
      if (row.imageUrl && isValidImageUrlOrDataUrl(row.imageUrl)) existing.imageUrl = row.imageUrl;
      if (row.category) {
        const matchedCat = store.categories.find(
          (c) =>
            c.id.toLowerCase() === row.category!.toLowerCase() ||
            c.name.toLowerCase() === row.category!.toLowerCase() ||
            c.slug.toLowerCase() === row.category!.toLowerCase()
        );
        if (matchedCat) {
          existing.categoryId = matchedCat.id;
          existing.categoryName = matchedCat.name;
          existing.categorySlug = matchedCat.slug;
        }
      }
      if (row.sellingPrice !== undefined && row.sellingPrice > 0) {
        existing.sellingPrice = Math.round(row.sellingPrice);
      }
      if (row.buyingPrice !== undefined && row.buyingPrice >= 0) {
        existing.buyingPrice = Math.round(row.buyingPrice);
      }
      if (row.discountedPrice !== undefined) {
        if (row.discountedPrice === null) {
          existing.discountedPrice = null;
        } else if (row.discountedPrice > 0 && row.discountedPrice < existing.sellingPrice) {
          existing.discountedPrice = Math.round(row.discountedPrice);
        }
      } else if (existing.discountedPrice !== null && existing.discountedPrice >= existing.sellingPrice) {
        existing.discountedPrice = null;
      }
      if (row.stock !== undefined && row.stock >= 0) {
        const nextQty = Math.floor(row.stock);
        const target = existing.branchId || defaultBranch;
        const delta = nextQty - existing.availableQuantity;
        existing.availableQuantity = nextQty;
        existing.branchStock[target] = Math.max(0, (existing.branchStock[target] ?? 0) + delta);
      }
      if (row.status) {
        existing.status = row.status === 'active' && existing.availableQuantity === 0 ? 'out_of_stock' : row.status;
      }
      updated++;
      continue;
    }

    const sellingPrice = row.sellingPrice;
    if (!row.name || sellingPrice === undefined || sellingPrice <= 0) {
      skipped++;
      continue;
    }
    const matchedCat =
      (row.category
        ? store.categories.find(
            (c) =>
              c.id.toLowerCase() === row.category!.toLowerCase() ||
              c.name.toLowerCase() === row.category!.toLowerCase() ||
              c.slug.toLowerCase() === row.category!.toLowerCase()
          )
        : undefined) || store.categories[0];
    const stock = Math.max(0, Math.floor(row.stock ?? 10));
    const roundedSell = Math.round(sellingPrice);
    const roundedDisc =
      row.discountedPrice && row.discountedPrice > 0 && row.discountedPrice < roundedSell
        ? Math.round(row.discountedPrice)
        : null;
    const requestedSku = row.sku?.trim().toUpperCase();
    const sku =
      requestedSku && !store.products.some((p) => p.sku.toUpperCase() === requestedSku)
        ? requestedSku
        : generateSku(matchedCat.slug, store.products.length + 1);
    const requestedBarcode = row.barcode ? normalizeBarcode(row.barcode) : null;
    const barcode =
      requestedBarcode && !store.products.some((p) => p.barcode.toUpperCase() === requestedBarcode.toUpperCase())
        ? requestedBarcode
        : `6161199${String(Date.now() + i).slice(-6)}`;

    store.products.unshift({
      id: `prod-csv-${Date.now()}-${i}`,
      sku,
      barcode,
      name: row.name,
      slug: row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: row.description || 'Imported via bulk CSV catalogue upload.',
      imageUrl: row.imageUrl && isValidImageUrlOrDataUrl(row.imageUrl) ? row.imageUrl : IMG_PANTRY,
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      categorySlug: matchedCat.slug,
      subcategory: row.subcategory || 'Imported',
      brand: row.brand || 'General',
      buyingPrice: row.buyingPrice !== undefined && row.buyingPrice >= 0 ? Math.round(row.buyingPrice) : Math.round(roundedSell * 0.72),
      sellingPrice: roundedSell,
      discountedPrice: roundedDisc,
      availableQuantity: stock,
      minStockLevel: 10,
      unit: row.unit || '1 Unit',
      weight: row.weight || row.unit || '500g',
      expiryDate: null,
      status: row.status ? (row.status === 'active' && stock === 0 ? 'out_of_stock' : row.status) : stock === 0 ? 'out_of_stock' : 'active',
      featured: false,
      bestSeller: false,
      newArrival: true,
      trending: false,
      variations: [],
      branchStock: { 'br-nbo-kil': stock, 'br-nbo-wst': 0, 'br-nbo-krn': 0 },
      rating: 4.5,
      reviewCount: 0,
      isDemoData: false,
    });
    added++;
  }
  addAuditLog(
    actor.name,
    actor.role,
    'BULK_CSV_IMPORT',
    'Products',
    `CSV upsert complete: ${added} added, ${updated} updated, ${skipped} skipped`
  );
  persistStore();
  res.json({ added, updated, skipped });
});

app.post('/api/admin/categories', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can add categories.' });
    return;
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  const iconKey = typeof req.body?.iconKey === 'string' ? req.body.iconKey.trim() : 'grid';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const store = getStore();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `aisle-${Date.now()}`;
  if (store.categories.some((c) => c.slug === slug || c.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: `Aisle "${name}" already exists.` });
    return;
  }
  const nextSort = store.categories.reduce((max, c) => Math.max(max, c.sortOrder || 0), 0) + 1;
  const cat = {
    id: `cat-${slug}-${crypto.randomBytes(2).toString('hex')}`,
    slug,
    name,
    description: description || `Curated ${name.toLowerCase()} essentials delivered to your doorstep.`,
    imageUrl: imageUrl && isValidImageUrlOrDataUrl(imageUrl) ? imageUrl : IMG_PANTRY,
    iconKey,
    sortOrder: Number.isFinite(Number(req.body?.sortOrder)) ? Math.floor(Number(req.body.sortOrder)) : nextSort,
  };
  store.categories.push(cat);
  addAuditLog(actor.name, actor.role, 'CATEGORY_CREATE', cat.id, `Created aisle "${cat.name}"`);
  persistStore();
  res.status(201).json({ category: cat });
});

app.put('/api/admin/categories/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can edit categories.' });
    return;
  }
  const store = getStore();
  const cat = store.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    const nextName = req.body.name.trim();
    const nextSlug = nextName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || cat.slug;
    if (
      store.categories.some(
        (c) => c.id !== cat.id && (c.name.toLowerCase() === nextName.toLowerCase() || c.slug === nextSlug)
      )
    ) {
      res.status(409).json({ error: `Another aisle already uses "${nextName}".` });
      return;
    }
    cat.name = nextName;
    cat.slug = nextSlug;
    for (const p of store.products) {
      if (p.categoryId === cat.id) {
        p.categoryName = cat.name;
        p.categorySlug = cat.slug;
      }
    }
  }
  if (typeof req.body?.description === 'string') cat.description = req.body.description.trim();
  if (typeof req.body?.imageUrl === 'string' && req.body.imageUrl.trim() && isValidImageUrlOrDataUrl(req.body.imageUrl.trim())) {
    cat.imageUrl = req.body.imageUrl.trim();
  }
  if (typeof req.body?.sortOrder === 'number' && Number.isFinite(req.body.sortOrder)) {
    cat.sortOrder = Math.max(0, Math.floor(req.body.sortOrder));
  }
  addAuditLog(actor.name, actor.role, 'CATEGORY_UPDATE', cat.id, `Updated aisle "${cat.name}"`);
  persistStore();
  res.json({ category: cat });
});

app.delete('/api/admin/categories/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Only administrators can delete categories.' });
    return;
  }
  const store = getStore();
  const idx = store.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const cat = store.categories[idx];
  const count = store.products.filter((p) => p.categoryId === cat.id).length;
  if (count > 0) {
    res.status(400).json({ error: `Move the ${count} product(s) out of "${cat.name}" before deleting it.` });
    return;
  }
  store.categories.splice(idx, 1);
  addAuditLog(actor.name, actor.role, 'CATEGORY_DELETE', cat.id, `Deleted empty aisle "${cat.name}"`);
  persistStore();
  res.json({ deletedId: cat.id });
});

app.post('/api/admin/inventory/adjust', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'inventory.manage')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const product = store.products.find((p) => p.id === req.body.productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const type = String(req.body.type || 'adjustment') as 'receive' | 'adjustment' | 'damage' | 'expired' | 'return';
  const rawQty = Math.floor(Number(req.body.quantity) || 0);
  if (rawQty === 0) {
    res.status(400).json({ error: 'Quantity must be non-zero.' });
    return;
  }
  const delta = type === 'damage' || type === 'expired' ? -Math.abs(rawQty) : type === 'receive' || type === 'return' ? Math.abs(rawQty) : rawQty;
  const branchId = String(req.body.branchId || product.branchId || 'br-nbo-kil');
  const nextBranchQty = Math.max(0, (product.branchStock[branchId] ?? 0) + delta);
  product.branchStock[branchId] = nextBranchQty;
  product.availableQuantity = Object.values(product.branchStock).reduce((sum, v) => sum + v, 0);
  if (product.status !== 'draft') {
    product.status = product.availableQuantity === 0 ? 'out_of_stock' : 'active';
  }
  const movement = {
    id: `mv-${Date.now()}`,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    branchId,
    type,
    quantityDelta: delta,
    note: String(req.body.note || `${type} recorded`),
    actor: actor.name,
    createdAt: new Date().toISOString(),
  };
  store.stockMovements.unshift(movement);
  addAuditLog(actor.name, actor.role, 'INVENTORY_ADJUST', product.sku, `${type} at ${branchId}: ${delta > 0 ? '+' : ''}${delta} units`);
  persistStore();
  res.json({ product, movement });
});

app.post('/api/admin/pos/checkout', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'pos.sell')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const items: Array<{ productId: string; quantity: number }> = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0) {
    res.status(400).json({ error: 'Add at least one item to complete the POS sale.' });
    return;
  }
  const branchId = String(req.body.branchId || 'br-nbo-kil');
  const paymentMethod: PaymentMethod = ['mpesa', 'cod', 'bank_transfer', 'card'].includes(req.body.paymentMethod)
    ? req.body.paymentMethod
    : 'cod';
  const orderItems = [];
  for (const line of items) {
    const p = store.products.find((x) => x.id === line.productId);
    const qty = Math.max(1, Math.floor(Number(line.quantity) || 1));
    if (!p || p.availableQuantity < qty) {
      res.status(409).json({ error: `Insufficient stock for ${p?.name ?? 'product'}.` });
      return;
    }
    const unitPrice = p.discountedPrice ?? p.sellingPrice;
    orderItems.push({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      variationLabel: p.unit,
      unit: p.unit,
      quantity: qty,
      unitPrice,
      buyingPrice: p.buyingPrice,
      lineTotal: unitPrice * qty,
      imageUrl: p.imageUrl,
    });
  }
  for (const l of orderItems) {
    const p = store.products.find((x) => x.id === l.productId)!;
    p.availableQuantity = Math.max(0, p.availableQuantity - l.quantity);
    p.branchStock[branchId] = Math.max(0, (p.branchStock[branchId] ?? 0) - l.quantity);
    if (p.availableQuantity === 0) p.status = 'out_of_stock';
    store.stockMovements.unshift({
      id: `mv-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      branchId,
      type: 'sale',
      quantityDelta: -l.quantity,
      note: 'In-store POS counter checkout',
      actor: actor.name,
      createdAt: new Date().toISOString(),
    });
  }
  const totals = calculateCartTotals({ items: orderItems });
  const nowIso = new Date().toISOString();
  const orderNumber = `POS-2026-${1001 + store.orders.length}`;
  const order: Order = {
    id: `ord-pos-${Date.now()}`,
    orderNumber,
    source: 'pos',
    branchId,
    customerId: null,
    customerName: String(req.body.customerName || 'Walk-in POS Customer'),
    customerEmail: 'pos@doorstep.co.ke',
    customerPhone: String(req.body.customerPhone || '+254700000000'),
    zoneId: 'pos',
    zoneName: 'In-Store Counter',
    deliveryAddress: store.branches.find((b) => b.id === branchId)?.name ?? 'Flagship Store',
    landmark: 'POS Register',
    deliveryDate: nowIso.slice(0, 10),
    timeSlot: 'Immediate',
    deliveryInstructions: '',
    contactBeforeArrival: false,
    items: orderItems,
    subtotal: totals.subtotal,
    discountAmount: 0,
    promoCode: null,
    deliveryFee: 0,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    costOfGoodsSold: orderItems.reduce((s, i) => s + i.buyingPrice * i.quantity, 0),
    paymentMethod,
    paymentStatus: 'Successful',
    paymentReference: `POS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    orderStatus: 'Delivered',
    riderId: null,
    riderName: null,
    deliveryConfirmationCode: '0000',
    deliveryProofNote: `Processed at POS by ${actor.name}`,
    activity: [{ at: nowIso, status: 'Delivered', note: 'POS transaction completed', actor: actor.name }],
    createdAt: nowIso,
    isDemoData: false,
  };
  store.orders.unshift(order);
  store.payments.unshift({
    id: `pay-pos-${Date.now()}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    method: paymentMethod,
    amount: order.totalAmount,
    status: 'Successful',
    reference: order.paymentReference!,
    channelNote: 'In-store POS Cashier',
    verifiedBy: actor.name,
    createdAt: nowIso,
    isDemoData: false,
  });
  addAuditLog(actor.name, actor.role, 'POS_SALE', order.orderNumber, `Sold KSh ${order.totalAmount} (${orderItems.length} items)`);
  persistStore();
  res.status(201).json({ order });
});

app.put('/api/admin/orders/:id/status', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const status = String(req.body.status) as OrderStatus;
  order.orderStatus = status;
  if (req.body.deliveryProofNote) {
    order.deliveryProofNote = String(req.body.deliveryProofNote);
  }
  if (status === 'Paid' || (status === 'Delivered' && order.paymentMethod === 'cod')) {
    order.paymentStatus = 'Successful';
    const pay = store.payments.find((p) => p.orderId === order.id);
    if (pay) {
      pay.status = 'Successful';
      pay.verifiedBy = actor.name;
    }
  }
  if (status === 'Delivered' && order.riderId) {
    const rider = store.riders.find((r) => r.id === order.riderId);
    if (rider) {
      rider.activeDeliveries = Math.max(0, rider.activeDeliveries - 1);
      rider.completedDeliveries += 1;
      rider.status = rider.activeDeliveries === 0 ? 'Available' : 'On Delivery';
    }
  }
  order.activity.push({
    at: new Date().toISOString(),
    status,
    note: String(req.body.note || `Status updated to ${status}`),
    actor: actor.name,
  });
  addAuditLog(actor.name, actor.role, 'ORDER_STATUS', order.orderNumber, `Changed status to ${status}`);
  persistStore();
  res.json({ order });
});

app.put('/api/admin/orders/:id/assign-rider', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  const rider = store.riders.find((r) => r.id === req.body.riderId);
  if (!order || !rider) {
    res.status(404).json({ error: 'Order or rider not found.' });
    return;
  }
  order.riderId = rider.id;
  order.riderName = rider.name;
  order.orderStatus = 'Assigned to rider';
  rider.activeDeliveries += 1;
  rider.status = 'On Delivery';
  order.activity.push({
    at: new Date().toISOString(),
    status: 'Assigned to rider',
    note: `Assigned to ${rider.name} (${rider.vehicle} · ${rider.plateNumber})`,
    actor: actor.name,
  });
  addAuditLog(actor.name, actor.role, 'RIDER_ASSIGN', order.orderNumber, `Assigned ${rider.name}`);
  persistStore();
  res.json({ order, rider });
});

app.put('/api/admin/payments/:id/verify', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const payment = store.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  const newStatus = req.body.status === 'Failed' ? 'Failed' : req.body.status === 'Refunded' ? 'Refunded' : 'Successful';
  payment.status = newStatus;
  payment.verifiedBy = actor.name;
  const order = store.orders.find((o) => o.id === payment.orderId);
  if (order) {
    order.paymentStatus = newStatus;
    if (newStatus === 'Successful' && order.orderStatus === 'Pending') {
      order.orderStatus = 'Paid';
    }
    if (newStatus === 'Refunded') {
      order.orderStatus = 'Refunded';
    }
    order.activity.push({
      at: new Date().toISOString(),
      status: order.orderStatus,
      note: `Payment marked ${newStatus} by ${actor.name}`,
      actor: actor.name,
    });
  }
  addAuditLog(actor.name, actor.role, 'PAYMENT_VERIFY', payment.reference, `Marked ${newStatus}`);
  persistStore();
  res.json({ payment });
});

app.post('/api/admin/zones', (req, res) => {
  const store = getStore();
  const zone = {
    id: `z-${Date.now()}`,
    county: String(req.body.county || 'Nairobi'),
    town: String(req.body.town || 'Nairobi'),
    estate: String(req.body.estate || ''),
    name: String(req.body.name || req.body.estate || 'New Zone'),
    branchId: String(req.body.branchId || 'br-nbo-kil'),
    fee: Math.max(0, Number(req.body.fee) || 200),
    minOrderValue: Math.max(0, Number(req.body.minOrderValue) || 500),
    freeDeliveryThreshold: Math.max(0, Number(req.body.freeDeliveryThreshold) || 3500),
    etaWindow: String(req.body.etaWindow || '45 – 75 mins'),
    active: req.body.active !== false,
  };
  store.zones.push(zone);
  persistStore();
  res.status(201).json({ zone });
});

app.put('/api/admin/zones/:id', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const zone = store.zones.find((z) => z.id === req.params.id);
  if (!zone) {
    res.status(404).json({ error: 'Zone not found.' });
    return;
  }
  if (typeof req.body.active === 'boolean') zone.active = req.body.active;
  if (typeof req.body.fee === 'number' && Number.isFinite(req.body.fee)) zone.fee = Math.max(0, Math.round(req.body.fee));
  if (typeof req.body.baseDistanceKm === 'number' && Number.isFinite(req.body.baseDistanceKm)) {
    zone.baseDistanceKm = Math.max(0, Math.round(req.body.baseDistanceKm * 10) / 10);
  }
  if (typeof req.body.perKmFee === 'number' && Number.isFinite(req.body.perKmFee)) {
    zone.perKmFee = Math.max(0, Math.round(req.body.perKmFee));
  }
  if (typeof req.body.minOrderValue === 'number' && Number.isFinite(req.body.minOrderValue)) {
    zone.minOrderValue = Math.max(0, Math.round(req.body.minOrderValue));
  }
  if (typeof req.body.freeDeliveryThreshold === 'number' && Number.isFinite(req.body.freeDeliveryThreshold)) {
    zone.freeDeliveryThreshold = Math.max(0, Math.round(req.body.freeDeliveryThreshold));
  }
  if (typeof req.body.etaWindow === 'string' && req.body.etaWindow.trim()) {
    zone.etaWindow = req.body.etaWindow.trim();
  }
  if (typeof req.body.branchId === 'string' && store.branches.some((b) => b.id === req.body.branchId)) {
    zone.branchId = req.body.branchId;
  }
  if (Array.isArray(req.body.neighbourhoods)) {
    zone.neighbourhoods = req.body.neighbourhoods.map((n: unknown) => String(n).trim()).filter(Boolean);
  }
  addAuditLog(actor.name, actor.role, 'ZONE_UPDATE', zone.id, `Updated ${zone.name} (fee KSh ${zone.fee}, active=${zone.active})`);
  persistStore();
  res.json({ zone });
});

// ---------- LOCATION DIRECTORY CRUD, GEOCODING & ANALYTICS ----------
const locationSchema = z.object({
  name: z.string().trim().min(2).max(140),
  chain: z.string().trim().max(80).optional(),
  category: z.enum([
    'supermarket',
    'mall',
    'mini_supermarket',
    'convenience_shop',
    'shopping_centre',
    'residential_estate',
    'market_commercial',
  ]),
  county: z.string().trim().min(2).max(60).optional().default('Nairobi'),
  zoneId: z.string().trim().min(1),
  neighbourhood: z.string().trim().min(2).max(100),
  address: z.string().trim().max(260).optional().default(''),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lng: z.number().finite().min(-180).max(180).nullable().optional(),
  placeId: z.string().trim().max(180).nullable().optional(),
  verified: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
  coordSource: z
    .enum(['user_verified', 'google_places', 'google_geocoding', 'manual_admin', 'unverified'])
    .optional(),
  notes: z.string().trim().max(400).optional(),
});

app.post('/api/admin/locations', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'delivery.manage') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const parsed = locationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid name, category, delivery zone, and neighbourhood.' });
    return;
  }
  const store = getStore();
  if (!store.zones.some((z) => z.id === parsed.data.zoneId)) {
    res.status(400).json({ error: 'Selected delivery zone does not exist.' });
    return;
  }
  const duplicate = isDuplicateLocation(store.locations, {
    name: parsed.data.name,
    zoneId: parsed.data.zoneId,
    placeId: parsed.data.placeId,
    address: parsed.data.address,
  });
  if (duplicate) {
    res.status(409).json({
      error: `Duplicate location detected: "${duplicate.name}" already exists in this zone.`,
    });
    return;
  }
  const nowIso = new Date().toISOString();
  const hasCoords = parsed.data.lat != null && parsed.data.lng != null;
  const resolvedSource: LocationCoordSource =
    parsed.data.coordSource ?? (hasCoords ? 'manual_admin' : 'unverified');
  const loc: DeliveryLocation = {
    id: `loc-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    name: parsed.data.name,
    chain: parsed.data.chain || undefined,
    category: parsed.data.category as LocationCategory,
    county: parsed.data.county || 'Nairobi',
    zoneId: parsed.data.zoneId,
    neighbourhood: parsed.data.neighbourhood,
    address: parsed.data.address || '',
    lat: hasCoords ? parsed.data.lat! : null,
    lng: hasCoords ? parsed.data.lng! : null,
    placeId: parsed.data.placeId || null,
    verified: Boolean(parsed.data.verified),
    active: parsed.data.active !== false,
    coordSource: resolvedSource,
    verifiedAt: parsed.data.verified ? nowIso : null,
    notes: parsed.data.notes || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.locations.unshift(loc);
  addAuditLog(actor.name, actor.role, 'LOCATION_CREATE', loc.name, `Added ${loc.category} in ${loc.neighbourhood}`);
  persistStore();
  res.status(201).json({ location: loc });
});

app.put('/api/admin/locations/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'delivery.manage') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const loc = store.locations.find((l) => l.id === req.params.id);
  if (!loc) {
    res.status(404).json({ error: 'Location not found.' });
    return;
  }
  const nextName = typeof req.body.name === 'string' && req.body.name.trim() ? req.body.name.trim() : loc.name;
  const nextZone = typeof req.body.zoneId === 'string' && req.body.zoneId.trim() ? req.body.zoneId.trim() : loc.zoneId;
  const nextPlaceId = req.body.placeId !== undefined ? (req.body.placeId ? String(req.body.placeId).trim() : null) : loc.placeId;
  const nextAddress = typeof req.body.address === 'string' ? req.body.address.trim() : loc.address;

  const duplicate = isDuplicateLocation(store.locations, {
    id: loc.id,
    name: nextName,
    zoneId: nextZone,
    placeId: nextPlaceId,
    address: nextAddress,
  });
  if (duplicate) {
    res.status(409).json({
      error: `Duplicate location detected: "${duplicate.name}" already uses that name, zone, or Place ID.`,
    });
    return;
  }

  loc.name = nextName;
  loc.zoneId = nextZone;
  loc.address = nextAddress;
  loc.placeId = nextPlaceId;
  if (typeof req.body.chain === 'string') loc.chain = req.body.chain.trim() || undefined;
  if (typeof req.body.category === 'string') loc.category = req.body.category as LocationCategory;
  if (typeof req.body.neighbourhood === 'string' && req.body.neighbourhood.trim()) {
    loc.neighbourhood = req.body.neighbourhood.trim();
  }
  if (req.body.lat !== undefined) {
    const latNum = req.body.lat === null || req.body.lat === '' ? null : Number(req.body.lat);
    if (latNum !== null && (!Number.isFinite(latNum) || latNum < -90 || latNum > 90)) {
      res.status(400).json({ error: 'Invalid latitude (-90 to 90).' });
      return;
    }
    loc.lat = latNum;
  }
  if (req.body.lng !== undefined) {
    const lngNum = req.body.lng === null || req.body.lng === '' ? null : Number(req.body.lng);
    if (lngNum !== null && (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180)) {
      res.status(400).json({ error: 'Invalid longitude (-180 to 180).' });
      return;
    }
    loc.lng = lngNum;
  }
  if (typeof req.body.verified === 'boolean') {
    loc.verified = req.body.verified;
    loc.verifiedAt = req.body.verified ? new Date().toISOString() : null;
  }
  if (typeof req.body.active === 'boolean') loc.active = req.body.active;
  if (typeof req.body.coordSource === 'string') loc.coordSource = req.body.coordSource as LocationCoordSource;
  if (typeof req.body.notes === 'string') loc.notes = req.body.notes.trim() || undefined;
  loc.updatedAt = new Date().toISOString();

  addAuditLog(actor.name, actor.role, 'LOCATION_UPDATE', loc.name, `verified=${loc.verified}, active=${loc.active}`);
  persistStore();
  res.json({ location: loc });
});

app.delete('/api/admin/locations/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'delivery.manage') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const idx = store.locations.findIndex((l) => l.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Location not found.' });
    return;
  }
  const [removed] = store.locations.splice(idx, 1);
  addAuditLog(actor.name, actor.role, 'LOCATION_DELETE', removed.name, `Removed location from ${removed.neighbourhood}`);
  persistStore();
  res.json({ ok: true });
});

app.post('/api/admin/locations/geocode', async (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'delivery.manage') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const query = String(req.body?.query || '').trim();
  if (query.length < 3) {
    res.status(400).json({ error: 'Enter a location name or street address to geocode.' });
    return;
  }
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) {
    res.status(503).json({
      error: 'Server geocoding key not set; verify using the browser Google Maps Places lookup.',
      fallbackToClientPlaces: true,
    });
    return;
  }
  try {
    const params = new URLSearchParams({
      address: `${query}, Nairobi, Kenya`,
      components: 'country:KE',
      region: 'ke',
      key: apiKey,
    });
    const resp = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`);
    const data = (await resp.json()) as {
      status?: string;
      error_message?: string;
      results?: Array<{
        formatted_address?: string;
        place_id?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    };
    if (data.status !== 'OK' || !data.results?.[0]?.geometry?.location) {
      res.status(404).json({
        error:
          data.status === 'REQUEST_DENIED'
            ? 'Server geocoding key is restricted; use the interactive Google Maps Places lookup instead.'
            : `No geocoding result found (${data.status || 'UNKNOWN'}).`,
        fallbackToClientPlaces: true,
      });
      return;
    }
    const top = data.results[0];
    res.json({
      formattedAddress: top.formatted_address || '',
      placeId: top.place_id || null,
      lat: top.geometry!.location!.lat!,
      lng: top.geometry!.location!.lng!,
      source: 'google_geocoding',
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Geocoding lookup failed.',
      fallbackToClientPlaces: true,
    });
  }
});

app.get('/api/admin/analytics/delivery', (_req, res) => {
  const store = getStore();
  const analytics = aggregateOrdersByZoneAndNeighbourhood(store.orders, store.zones);
  res.json(analytics);
});

app.post('/api/admin/expenses', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const amount = Number(req.body.amount);
  const description = String(req.body.description || '').trim();
  if (!description || !Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Provide a description and positive amount.' });
    return;
  }
  const expense = {
    id: `exp-${Date.now()}`,
    category: (req.body.category || 'Other') as 'Delivery & Fuel' | 'Salaries' | 'Utilities & Rent' | 'Payment Fees' | 'Packaging' | 'Marketing' | 'Other',
    description,
    amount: Math.round(amount),
    date: String(req.body.date || new Date().toISOString().slice(0, 10)),
    recordedBy: actor.name,
  };
  store.expenses.unshift(expense);
  addAuditLog(actor.name, actor.role, 'EXPENSE_ADD', expense.category, `KSh ${expense.amount}: ${expense.description}`);
  persistStore();
  res.status(201).json({ expense });
});

app.get('/api/admin/bank-accounts', (_req, res) => {
  const store = getStore();
  res.json({ bankAccounts: store.bankAccounts });
});

app.post('/api/admin/bank-accounts', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'finance.view') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const check = validateBankAccountInput(req.body ?? {});
  if (!check.valid || !check.sanitized) {
    res.status(400).json({ error: check.error || 'Invalid bank account details.' });
    return;
  }
  const store = getStore();
  const isDefault = Boolean(req.body.isDefault) || store.bankAccounts.length === 0;
  if (isDefault) {
    store.bankAccounts.forEach((b) => {
      b.isDefault = false;
    });
  }
  const bankAccount: BankAccount = {
    id: `bank-${Date.now()}`,
    bankName: check.sanitized.bankName,
    accountName: check.sanitized.accountName,
    accountNumber: check.sanitized.accountNumber,
    branchName: check.sanitized.branchName,
    paybillOrTill: check.sanitized.paybillOrTill || undefined,
    swiftCode: check.sanitized.swiftCode || undefined,
    currency: check.sanitized.currency,
    instructions: check.sanitized.instructions || undefined,
    isDefault,
    active: req.body.active !== false,
    isDemoData: false,
    createdAt: new Date().toISOString(),
  };
  store.bankAccounts.unshift(bankAccount);
  addAuditLog(
    actor.name,
    actor.role,
    'BANK_ACCOUNT_ADD',
    bankAccount.bankName,
    `Added account ${bankAccount.accountName} (${bankAccount.accountNumber})`
  );
  persistStore();
  res.status(201).json({ bankAccount });
});

app.put('/api/admin/bank-accounts/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'finance.view') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const acc = store.bankAccounts.find((b) => b.id === req.params.id);
  if (!acc) {
    res.status(404).json({ error: 'Bank account not found.' });
    return;
  }
  if (typeof req.body.active === 'boolean') {
    acc.active = req.body.active;
  }
  if (req.body.isDefault === true) {
    store.bankAccounts.forEach((b) => {
      b.isDefault = b.id === acc.id;
    });
    acc.active = true;
  }
  if (typeof req.body.instructions === 'string') {
    acc.instructions = req.body.instructions.trim() || undefined;
  }
  addAuditLog(actor.name, actor.role, 'BANK_ACCOUNT_UPDATE', acc.bankName, `Updated ${acc.accountNumber}`);
  persistStore();
  res.json({ bankAccount: acc });
});

app.delete('/api/admin/bank-accounts/:id', (req, res) => {
  const actor = getActor(req);
  if (!hasPermission(actor.role, 'finance.view') && !hasPermission(actor.role, 'admin.all')) {
    res.status(403).json({ error: 'Permission denied.' });
    return;
  }
  const store = getStore();
  const idx = store.bankAccounts.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Bank account not found.' });
    return;
  }
  const [removed] = store.bankAccounts.splice(idx, 1);
  if (removed.isDefault && store.bankAccounts.length > 0) {
    const nextActive = store.bankAccounts.find((b) => b.active) ?? store.bankAccounts[0];
    nextActive.isDefault = true;
  }
  addAuditLog(actor.name, actor.role, 'BANK_ACCOUNT_DELETE', removed.bankName, `Removed ${removed.accountNumber}`);
  persistStore();
  res.json({ ok: true });
});

app.post('/api/admin/promotions', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const code = String(req.body.code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Promo code is required.' });
    return;
  }
  const promo = {
    id: `promo-${Date.now()}`,
    code,
    title: String(req.body.title || code),
    description: String(req.body.description || ''),
    type: (req.body.type || 'percentage') as 'percentage' | 'fixed' | 'free_delivery',
    value: Math.max(0, Number(req.body.value) || 0),
    minSpend: Math.max(0, Number(req.body.minSpend) || 0),
    maxUses: Math.max(0, Number(req.body.maxUses) || 500),
    usedCount: 0,
    startsAt: new Date().toISOString(),
    expiresAt: req.body.expiresAt || '2027-12-31T23:59:59Z',
    active: true,
  };
  store.promotions.unshift(promo);
  addAuditLog(actor.name, actor.role, 'PROMO_CREATE', promo.code, `Created promo ${promo.title}`);
  persistStore();
  res.status(201).json({ promo });
});

app.post('/api/admin/suppliers', (req, res) => {
  const store = getStore();
  const supplier = {
    id: `sup-${Date.now()}`,
    name: String(req.body.name || '').trim(),
    contactName: String(req.body.contactName || ''),
    phone: String(req.body.phone || ''),
    email: String(req.body.email || ''),
    category: String(req.body.category || 'General'),
    leadTimeDays: Math.max(1, Number(req.body.leadTimeDays) || 2),
    balanceKES: Math.max(0, Number(req.body.balanceKES) || 0),
  };
  if (!supplier.name) {
    res.status(400).json({ error: 'Supplier name is required.' });
    return;
  }
  store.suppliers.unshift(supplier);
  persistStore();
  res.status(201).json({ supplier });
});

app.post('/api/admin/staff', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!fullName || !email) {
    res.status(400).json({ error: 'Staff name and email are required.' });
    return;
  }
  if (store.staff.some((s) => s.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'A staff member with this email already exists.' });
    return;
  }
  const rawPassword = typeof req.body.password === 'string' && req.body.password.trim()
    ? req.body.password.trim()
    : generateStrongPassword(16);
  const pwCheck = evaluatePasswordStrength(rawPassword);
  if (!pwCheck.valid) {
    res.status(400).json({ error: `Staff password too weak: ${pwCheck.errors[0]}` });
    return;
  }
  const member = {
    id: `stf-${Date.now()}`,
    fullName,
    email,
    phone: String(req.body.phone || '+254700000000'),
    role: (req.body.role || 'Cashier') as StaffRole,
    branchId: String(req.body.branchId || 'br-nbo-kil'),
    active: true,
    lastActiveAt: new Date().toISOString(),
    passwordHash: hashPassword(rawPassword),
  };
  store.staff.push(member);
  addAuditLog(actor.name, actor.role, 'STAFF_CREATE', member.email, `Assigned role ${member.role}`);
  persistStore();
  res.status(201).json({
    member: sanitizeStaff(member),
    temporaryPassword: req.body.password ? undefined : rawPassword,
  });
});

app.put('/api/admin/staff/:id', (req, res) => {
  const actor = getActor(req);
  const store = getStore();
  const m = store.staff.find((s) => s.id === req.params.id);
  if (!m) {
    res.status(404).json({ error: 'Staff member not found.' });
    return;
  }
  if (typeof req.body.active === 'boolean') m.active = req.body.active;
  if (typeof req.body.role === 'string') m.role = req.body.role as StaffRole;
  addAuditLog(actor.name, actor.role, 'STAFF_UPDATE', m.email, `Updated active=${m.active}, role=${m.role}`);
  persistStore();
  res.json({ member: sanitizeStaff(m) });
});

app.put('/api/admin/support/:id/reply', (req, res) => {
  const store = getStore();
  const t = store.supportTickets.find((x) => x.id === req.params.id);
  if (!t) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  t.adminReply = String(req.body.reply || '').trim();
  t.status = req.body.status === 'In Progress' ? 'In Progress' : 'Resolved';
  persistStore();
  res.json({ ticket: t });
});

app.get('/api/admin/export/orders.csv', (_req, res) => {
  const store = getStore();
  const header = 'OrderNumber,Date,Source,Customer,Phone,Zone,SubtotalKES,DiscountKES,DeliveryKES,TotalKES,PaymentMethod,PaymentStatus,OrderStatus\n';
  const rows = store.orders
    .map((o) =>
      [
        escapeCsvCell(o.orderNumber),
        escapeCsvCell(o.createdAt.slice(0, 10)),
        escapeCsvCell(o.source),
        escapeCsvCell(o.customerName),
        escapeCsvCell(o.customerPhone),
        escapeCsvCell(o.zoneName),
        escapeCsvCell(o.subtotal),
        escapeCsvCell(o.discountAmount),
        escapeCsvCell(o.deliveryFee),
        escapeCsvCell(o.totalAmount),
        escapeCsvCell(o.paymentMethod),
        escapeCsvCell(o.paymentStatus),
        escapeCsvCell(o.orderStatus),
      ].join(',')
    )
    .join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="doorstep-orders-export.csv"');
  res.send(header + rows);
});

app.post('/api/admin/demo/reset', (_req, res) => {
  resetDemoStore();
  res.json({ ok: true });
});

app.post('/api/admin/demo/clear', (_req, res) => {
  clearDemoOrdersAndRecords();
  res.json({ ok: true });
});

const hpQuoteRateLimit = createRateLimiter('hp-quote', 20, 15 * 60_000);
registerHirePurchaseRoutes(app, { getActor, rateLimit: hpQuoteRateLimit });

// ---------- M-PESA DARAJA LIVE STK PUSH & CALLBACK ----------
app.get('/api/admin/mpesa/status', (_req, res) => {
  res.json(getMpesaStatusSummary());
});

const mpesaRetryLimiter = createRateLimiter('mpesa-stk-retry', 8, 10 * 60_000);
app.post('/api/payments/mpesa/stk-push', mpesaRetryLimiter, async (req, res) => {
  const schema = z.object({
    orderNumber: z.string().trim().min(3).max(40),
    phone: z.string().trim().min(9).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid order number and Kenyan M-Pesa phone number.' });
    return;
  }
  const store = getStore();
  const order = store.orders.find(
    (o) => o.orderNumber.toUpperCase() === parsed.data.orderNumber.toUpperCase()
  );
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.paymentStatus === 'Successful' || order.orderStatus === 'Paid' || order.orderStatus === 'Delivered') {
    res.status(409).json({ error: 'This order has already been paid.' });
    return;
  }
  if (order.orderStatus === 'Cancelled' || order.orderStatus === 'Refunded') {
    res.status(400).json({ error: 'Cannot initiate payment for a cancelled or refunded order.' });
    return;
  }

  const stk = await initiateDarajaStkPush({
    phone: parsed.data.phone,
    amount: order.totalAmount,
    accountReference: order.orderNumber,
    transactionDesc: `Order ${order.orderNumber}`,
  });
  if (!stk.ok) {
    res.status(502).json({ error: stk.error || 'Unable to send M-Pesa prompt.' });
    return;
  }

  const nowIso = new Date().toISOString();
  order.paymentMethod = 'mpesa';
  order.paymentStatus = 'Processing';
  order.paymentReference = stk.checkoutRequestId;
  order.orderStatus = 'Payment processing';
  order.activity.push({
    at: nowIso,
    status: 'Payment processing',
    note:
      stk.mode === 'live'
        ? `M-Pesa STK Push re-sent to ${parsed.data.phone} (Ref: ${stk.checkoutRequestId}).`
        : `M-Pesa sandbox STK Push simulated (Ref: ${stk.checkoutRequestId}).`,
    actor: order.customerName,
  });

  const existingPay = store.payments.find((p) => p.orderId === order.id && p.method === 'mpesa');
  if (existingPay && existingPay.status !== 'Successful') {
    existingPay.reference = stk.checkoutRequestId;
    existingPay.status = 'Processing';
    existingPay.phoneNumber = parsed.data.phone;
  } else {
    store.payments.unshift({
      id: `pay-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      method: 'mpesa',
      amount: order.totalAmount,
      status: 'Processing',
      reference: stk.checkoutRequestId,
      phoneNumber: parsed.data.phone,
      channelNote: stk.mode === 'live' ? 'Safaricom Daraja STK Push Retry' : 'Daraja API Sandbox Retry',
      createdAt: nowIso,
      isDemoData: false,
    });
  }
  persistStore();
  res.json({
    ok: true,
    mode: stk.mode,
    reference: stk.checkoutRequestId,
    message: stk.customerMessage || 'M-Pesa prompt sent to your phone.',
  });
});

app.post('/api/payments/mpesa/callback', (req, res) => {
  const expectedToken = (process.env.MPESA_CALLBACK_TOKEN || '').trim();
  const providedToken =
    typeof req.query.token === 'string'
      ? req.query.token
      : typeof req.headers['x-callback-token'] === 'string'
        ? req.headers['x-callback-token']
        : undefined;
  if (!verifyCallbackToken(expectedToken, providedToken)) {
    res.status(403).json({ error: 'Invalid callback token.' });
    return;
  }

  const parsed = parseMpesaCallbackBody(req.body);
  if (!parsed) {
    res.status(400).json({ error: 'Invalid or missing M-Pesa callback payload.' });
    return;
  }

  const store = getStore();
  const pay = store.payments.find((p) => p.reference === parsed.checkoutRequestId);
  if (!pay) {
    res.status(404).json({ error: 'Payment reference not found.' });
    return;
  }

  // Idempotent guard against duplicate Safaricom callbacks
  if (pay.status === 'Successful' || pay.status === 'Refunded') {
    res.json({ ResultCode: 0, ResultDesc: 'Accepted (already processed)', ok: true, idempotent: true });
    return;
  }

  const order = store.orders.find((o) => o.id === pay.orderId);
  const nowIso = new Date().toISOString();

  if (parsed.resultCode === 0) {
    if (!isAmountMatched(pay.amount, parsed.amount)) {
      addAuditLog('M-Pesa Daraja', 'system', 'MPESA_AMOUNT_MISMATCH', pay.orderNumber, `Expected KSh ${pay.amount}, received KSh ${parsed.amount}`);
      pay.channelNote = `Amount mismatch flagged: expected KSh ${pay.amount}, received KSh ${parsed.amount}. Needs Finance review.`;
      persistStore();
      res.json({ ResultCode: 0, ResultDesc: 'Accepted for review', ok: true, reviewRequired: true });
      return;
    }

    pay.status = 'Successful';
    pay.verifiedBy = 'M-Pesa Daraja Callback';
    if (parsed.receiptNumber) {
      pay.channelNote = `Confirmed via Daraja · Receipt ${parsed.receiptNumber}`;
    }
    if (order) {
      order.paymentStatus = 'Successful';
      order.orderStatus = 'Paid';
      if (parsed.receiptNumber) {
        order.paymentReference = parsed.receiptNumber;
      }
      order.activity.push({
        at: nowIso,
        status: 'Paid',
        note: `M-Pesa payment confirmed${parsed.receiptNumber ? ` (Receipt: ${parsed.receiptNumber})` : ''}.`,
        actor: 'M-Pesa Daraja',
      });
    }
    addAuditLog('M-Pesa Daraja', 'system', 'MPESA_PAID', pay.orderNumber, `KSh ${pay.amount}${parsed.receiptNumber ? ` · ${parsed.receiptNumber}` : ''}`);
    persistStore();
  } else {
    pay.status = 'Failed';
    pay.channelNote = `M-Pesa cancelled/failed (${parsed.resultCode}): ${parsed.resultDesc}`;
    if (order && order.paymentStatus === 'Processing') {
      order.paymentStatus = 'Failed';
      order.activity.push({
        at: nowIso,
        status: order.orderStatus,
        note: `M-Pesa prompt not completed: ${parsed.resultDesc}. Customer can retry payment.`,
        actor: 'M-Pesa Daraja',
      });
    }
    persistStore();
  }

  res.json({ ResultCode: 0, ResultDesc: 'Accepted', ok: true });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  await initStore();
  // Finish pending database writes before a redeploy stops the process
  process.once('SIGTERM', () => {
    Promise.race([flushStore(), new Promise((r) => setTimeout(r, 5000))]).finally(() => process.exit(0));
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`Online Doorstep Supermarket server listening on http://localhost:${port}`);
    // Lightweight hourly check for due-soon & overdue Hire Purchase instalment notifications
    const timer = setInterval(() => {
      runHirePurchaseDueAlerts('Automated Billing Scheduler', 'system').catch(() => {
        // non-fatal
      });
    }, 60 * 60_000);
    if (typeof timer.unref === 'function') timer.unref();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
