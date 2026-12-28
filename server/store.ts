import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { pool } from './infra';
import type { AdminProduct, PublicProduct, StaffRole } from '../src/shared/types';
import {
  buildDemoHirePurchasePlans,
  buildNationwideSampleOrders,
  buildSeedProducts,
  buildSeedState,
  CATEGORY_SUPPLIER_MAP,
  DEFAULT_BANK_ACCOUNTS,
  defaultSecurityState,
  EXTENDED_SUPPLIERS,
  IMG_ELECTRONICS,
  INITIAL_CATEGORIES,
  LEGACY_CATEGORY_MAP,
  type DatabaseState,
} from './seedData';
import { getProductAudienceTags } from '../src/utils/audiences';
import { classifyMarketTier } from '../src/utils/marketTiers';
import { buildExtendedSeedLocations, buildSeedLocations, KENYA_EXTENDED_ZONES, NAIROBI_15_ZONES } from './nairobiDirectory';
import {
  LEGACY_GENERIC_BABY_IMAGES,
  LEGACY_GENERIC_GROCERY_IMAGES,
  resolveGroceryImage,
} from './groceryMedia';
import { isLegacyLifestyleImage } from './lifestyleMedia';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'doorstep_store.json');

// Session signing secret from env or ephemeral CSPRNG per runtime
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || typeof password !== 'string') return false;
  const [salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Timing-safe verification against a configured environment secret/password.
 * Hashes both sides with SHA-256 so comparison length never leaks.
 */
export function verifyEnvSecret(candidate: string, configuredSecret: string): boolean {
  if (!candidate || !configuredSecret) return false;
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(configuredSecret, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

/** Optional AES-256-GCM encryption for sensitive fields when DATA_ENCRYPTION_KEY is set. */
export function getDataEncryptionKey(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 16) return null;
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function encryptSensitiveField(plaintext: string): string {
  const key = getDataEncryptionKey();
  if (!key) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSensitiveField(value: string): string {
  if (!value.startsWith('enc:v1:')) return value;
  const key = getDataEncryptionKey();
  if (!key) return '';
  const parts = value.split(':');
  if (parts.length !== 5) return '';
  try {
    const iv = Buffer.from(parts[2], 'base64');
    const tag = Buffer.from(parts[3], 'base64');
    const data = Buffer.from(parts[4], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function getEnvAdminPassword(): string {
  return process.env.ADMIN_DASHBOARD_PASSWORD?.trim() || '';
}

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  kind: 'customer' | 'staff';
  role: 'customer' | StaffRole;
  tv: number;
  iat: number;
  exp: number;
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp' | 'iat' | 'tv'>,
  opts?: { ttlMs?: number; tokenVersion?: number }
): string {
  const now = Date.now();
  const defaultTtl = payload.kind === 'staff' ? 1000 * 60 * 60 : 1000 * 60 * 60 * 24 * 7;
  const body: SessionPayload = {
    ...payload,
    tv: opts?.tokenVersion ?? 1,
    iat: now,
    exp: now + (opts?.ttlMs ?? defaultTtl),
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicProduct(p: AdminProduct): PublicProduct {
  const { buyingPrice: _bp, supplierId: _sid, supplierName: _sn, ...rest } = p;
  void _bp;
  void _sid;
  void _sn;
  return rest;
}

let cachedState: DatabaseState | null = null;

// With Postgres, the record is read once at boot and written back after each change.
let databaseReady = false;
let bootDocument: string | null = null;
let dirty = false;
let writing: Promise<void> | null = null;

export async function initStore(): Promise<void> {
  if (!pool) {
    getStore();
    return;
  }
  await pool.query(
    'create table if not exists app_state (id int primary key, document text not null, updated_at timestamptz not null default now())'
  );
  await pool.query(
    'create table if not exists studio_images (id uuid primary key, prompt text not null, style text not null, mime text not null, bytes bytea not null, created_at timestamptz not null default now())'
  );
  const { rows } = await pool.query('select document from app_state where id = 1');
  if (rows[0]) {
    // Never fall back to seed data here: that would overwrite the real record.
    const text = decryptSensitiveField(rows[0].document);
    const parsed = text ? (JSON.parse(text) as DatabaseState) : null;
    if (parsed?.version !== 1 || !Array.isArray(parsed.products)) {
      throw new Error('Stored data could not be read. Check that DATA_ENCRYPTION_KEY has not changed.');
    }
    bootDocument = text;
  }
  databaseReady = true;
  getStore();
  persistStore();
  await flushStore();
}

function queueDatabaseSave(): void {
  dirty = true;
  writing ??= (async () => {
    while (dirty) {
      dirty = false;
      try {
        await pool!.query(
          'insert into app_state (id, document) values (1, $1) on conflict (id) do update set document = excluded.document, updated_at = now()',
          [encryptSensitiveField(JSON.stringify(serializableState()))]
        );
      } catch (err) {
        dirty = true;
        console.error('Saving to Postgres failed, retrying:', err instanceof Error ? err.message : err);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  })().finally(() => {
    writing = null;
    if (dirty) queueDatabaseSave();
  });
}

export async function flushStore(): Promise<void> {
  while (writing) await writing;
}

// Encrypt sensitive bank account numbers at rest when DATA_ENCRYPTION_KEY is configured
function serializableState(): DatabaseState {
  const state = cachedState!;
  if (!getDataEncryptionKey()) return state;
  return {
    ...state,
    bankAccounts: state.bankAccounts.map((b) => ({
      ...b,
      accountNumber: b.accountNumber.startsWith('enc:v1:') ? b.accountNumber : encryptSensitiveField(b.accountNumber),
    })),
  };
}

function ensureSecurityState(state: Partial<DatabaseState>): boolean {
  if (!state.security || typeof state.security !== 'object') {
    state.security = defaultSecurityState();
    return true;
  }
  const defaults = defaultSecurityState();
  let changed = false;
  if (typeof state.security.tokenVersion !== 'number' || state.security.tokenVersion < 1) {
    state.security.tokenVersion = defaults.tokenVersion;
    changed = true;
  }
  if (typeof state.security.sessionTimeoutMinutes !== 'number' || state.security.sessionTimeoutMinutes < 15) {
    state.security.sessionTimeoutMinutes = defaults.sessionTimeoutMinutes;
    changed = true;
  }
  if (typeof state.security.failedLoginAttempts !== 'number') {
    state.security.failedLoginAttempts = 0;
    changed = true;
  }
  if (state.security.adminPasswordHash === undefined) {
    state.security.adminPasswordHash = null;
    changed = true;
  }
  return changed;
}

export function getStore(): DatabaseState {
  if (cachedState) return cachedState;
  if (pool && !databaseReady) throw new Error('getStore() called before initStore()');
  try {
    const raw = bootDocument ?? (fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf8') : null);
    if (raw) {
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.products)) {
        if (!Array.isArray(parsed.bankAccounts)) {
          parsed.bankAccounts = DEFAULT_BANK_ACCOUNTS.map((b) => ({ ...b }));
        }
        const hasNonNairobiBranch =
          !Array.isArray(parsed.branches) ||
          parsed.branches.some((b) => b.county !== 'Nairobi' || !b.id.startsWith('br-nbo-'));
        if (hasNonNairobiBranch) {
          const fresh = buildSeedState(hashPassword);
          const customBankAccounts = parsed.bankAccounts.filter((b) => !b.isDemoData);
          const customProducts = parsed.products
            .filter((p) => !p.isDemoData)
            .map((p) => ({
              ...p,
              branchStock: {
                'br-nbo-kil': p.branchStock['br-nbo-kil'] ?? p.branchStock['br-nbo'] ?? p.availableQuantity,
                'br-nbo-wst': p.branchStock['br-nbo-wst'] ?? p.branchStock['br-ksi'] ?? 0,
                'br-nbo-krn': p.branchStock['br-nbo-krn'] ?? p.branchStock['br-hmb'] ?? 0,
              },
            }));
          fresh.bankAccounts = [...customBankAccounts, ...fresh.bankAccounts];
          if (customProducts.length > 0) {
            fresh.products = [...customProducts, ...fresh.products];
          }
          if (parsed.security) fresh.security = parsed.security;
          ensureSecurityState(fresh);
          cachedState = fresh;
          persistStore();
          return cachedState;
        }
        let migrated = false;
        if (!Array.isArray(parsed.locations) || parsed.locations.length === 0) {
          parsed.locations = buildSeedLocations();
          migrated = true;
        }
        const allSeedZones = [...NAIROBI_15_ZONES, ...KENYA_EXTENDED_ZONES];
        if (!Array.isArray(parsed.zones)) {
          parsed.zones = allSeedZones.map((z) => ({ ...z }));
          migrated = true;
        } else {
          const existingZoneIds = new Set(parsed.zones.map((z) => z.id));
          for (const seedZone of allSeedZones) {
            if (!existingZoneIds.has(seedZone.id)) {
              parsed.zones.push({ ...seedZone, neighbourhoods: seedZone.neighbourhoods ? [...seedZone.neighbourhoods] : undefined });
              migrated = true;
            } else {
              const target = parsed.zones.find((z) => z.id === seedZone.id)!;
              if (!Array.isArray(target.neighbourhoods) || target.neighbourhoods.length === 0) {
                target.neighbourhoods = seedZone.neighbourhoods ? [...seedZone.neighbourhoods] : [];
                target.baseDistanceKm = target.baseDistanceKm ?? seedZone.baseDistanceKm;
                target.perKmFee = target.perKmFee ?? seedZone.perKmFee;
                target.name = seedZone.name;
                target.estate = seedZone.estate;
                migrated = true;
              }
            }
          }
        }
        // Append unverified regional county landmarks if missing
        const existingLocIds = new Set(parsed.locations.map((l) => l.id));
        for (const extLoc of buildExtendedSeedLocations()) {
          if (!existingLocIds.has(extLoc.id)) {
            parsed.locations.push(extLoc);
            migrated = true;
          }
        }
        if (ensureSecurityState(parsed)) {
          migrated = true;
        }
        // Neutralize legacy weak demo staff passwords if still present on disk
        if (Array.isArray(parsed.staff)) {
          for (const member of parsed.staff) {
            if (
              member.passwordHash &&
              (verifyPassword('Admin123!', member.passwordHash) ||
                verifyPassword('Staff123!', member.passwordHash) ||
                verifyPassword('Rider123!', member.passwordHash))
            ) {
              member.passwordHash = '';
              migrated = true;
            }
          }
        }
        // Non-destructive migration to the 14 product categories (12 supermarket + Furniture & Electronics)
        const existingCatIds = new Set(Array.isArray(parsed.categories) ? parsed.categories.map((c) => c.id) : []);
        const expectedCatIds = new Set(INITIAL_CATEGORIES.map((c) => c.id));
        const hasAllExpectedCats =
          Array.isArray(parsed.categories) &&
          INITIAL_CATEGORIES.every((c) => existingCatIds.has(c.id)) &&
          parsed.categories.every((c) => expectedCatIds.has(c.id));
        if (!hasAllExpectedCats) {
          parsed.categories = INITIAL_CATEGORIES.map((c) => ({ ...c }));
          const newCatLookup = new Map(INITIAL_CATEGORIES.map((c) => [c.id, c]));
          for (const p of parsed.products) {
            const mappedId = LEGACY_CATEGORY_MAP[p.categoryId] || (newCatLookup.has(p.categoryId) ? p.categoryId : 'cat-cereals-dry');
            const cat = newCatLookup.get(mappedId)!;
            p.categoryId = cat.id;
            p.categoryName = cat.name;
            p.categorySlug = cat.slug;
          }
          migrated = true;
        }
        // Ensure Furniture & Electronics suppliers exist
        if (Array.isArray(parsed.suppliers)) {
          const existingSupIds = new Set(parsed.suppliers.map((s) => s.id));
          for (const sup of EXTENDED_SUPPLIERS) {
            if (!existingSupIds.has(sup.id)) {
              parsed.suppliers.push({ ...sup });
              migrated = true;
            }
          }
        }
        // Append any missing seed products (including Power Cables, Music & Band, and tiered commodities)
        const seedProducts = buildSeedProducts();
        const existingNames = new Set(parsed.products.map((p) => p.name.toLowerCase()));
        for (const sp of seedProducts) {
          if (!existingNames.has(sp.name.toLowerCase())) {
            parsed.products.push(sp);
            existingNames.add(sp.name.toLowerCase());
            migrated = true;
          }
        }
        // Upgrade Electronics category & demo item imagery to enhanced 3D render and ensure fair discounts & audience tags
        for (const cat of parsed.categories) {
          if (cat.id === 'cat-electronics' && cat.imageUrl !== IMG_ELECTRONICS) {
            cat.imageUrl = IMG_ELECTRONICS;
            migrated = true;
          }
        }
        for (const p of parsed.products) {
          if (p.isDemoData && p.categoryId === 'cat-electronics' && p.imageUrl !== IMG_ELECTRONICS) {
            p.imageUrl = IMG_ELECTRONICS;
            migrated = true;
          }
          if (p.isDemoData && (p.discountedPrice === null || p.discountedPrice === undefined || p.discountedPrice >= p.sellingPrice)) {
            const safeMinFloor = Math.round(p.buyingPrice * 1.06);
            const fairDiscount = Math.max(safeMinFloor, Math.round((p.sellingPrice * 0.9) / 5) * 5);
            if (fairDiscount < p.sellingPrice) {
              p.discountedPrice = fairDiscount;
              migrated = true;
            }
          }
          if (!Array.isArray(p.audienceTags) || p.audienceTags.length === 0) {
            p.audienceTags = getProductAudienceTags({ categoryId: p.categoryId });
            migrated = true;
          }
          if (!p.platformSource) {
            p.platformSource = 'Kenya Verified Market Rate';
            migrated = true;
          }
          if (!p.marketTier) {
            p.marketTier = classifyMarketTier({
              categoryId: p.categoryId,
              sellingPrice: p.sellingPrice,
              discountedPrice: p.discountedPrice,
              name: p.name,
            });
            migrated = true;
          }
        }
        // Append sample nationwide Furniture & Electronics orders if missing
        if (Array.isArray(parsed.orders) && Array.isArray(parsed.payments)) {
          const existingOrderIds = new Set(parsed.orders.map((o) => o.id));
          const existingPayOrderIds = new Set(parsed.payments.map((p) => p.orderId));
          for (const ord of buildNationwideSampleOrders(parsed.products)) {
            if (!existingOrderIds.has(ord.id)) {
              parsed.orders.push(ord);
              migrated = true;
            }
            if (!existingPayOrderIds.has(ord.id)) {
              parsed.payments.push({
                id: `pay-${ord.id.replace('ord-', '')}`,
                orderId: ord.id,
                orderNumber: ord.orderNumber,
                customerName: ord.customerName,
                method: ord.paymentMethod,
                amount: ord.totalAmount,
                status: ord.paymentStatus,
                reference: ord.paymentReference ?? `REF-${ord.orderNumber}`,
                phoneNumber: ord.customerPhone,
                channelNote:
                  ord.paymentMethod === 'bank_transfer'
                    ? 'Nationwide Bank Transfer / RTGS'
                    : ord.paymentMethod === 'mpesa'
                    ? 'Daraja Sandbox Simulation (Demo)'
                    : 'Cash Collected on Delivery',
                verifiedBy: ord.paymentStatus === 'Successful' ? 'System (Demo)' : undefined,
                createdAt: ord.createdAt,
                isDemoData: true,
              });
              migrated = true;
            }
          }
        }
        // Backfill internal supplier & primary branchId on existing products
        for (const p of parsed.products) {
          if (!p.supplierId || !p.supplierName) {
            const sup = CATEGORY_SUPPLIER_MAP[p.categoryId] ?? { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' };
            p.supplierId = sup.id;
            p.supplierName = sup.name;
            migrated = true;
          }
          if (!p.branchId) {
            p.branchId = 'br-nbo-kil';
            migrated = true;
          }
        }
        // Decrypt bank accounts if encrypted on disk with DATA_ENCRYPTION_KEY
        if (Array.isArray(parsed.bankAccounts)) {
          for (const b of parsed.bankAccounts) {
            if (b.accountNumber.startsWith('enc:v1:')) {
              const dec = decryptSensitiveField(b.accountNumber);
              if (dec) b.accountNumber = dec;
            }
          }
        }
        // Non-destructive Lipa Mdogo Mdogo plans backfill & label migration
        if (!Array.isArray(parsed.hirePurchasePlans)) {
          parsed.hirePurchasePlans = buildDemoHirePurchasePlans(parsed.products, parsed.branches, parsed.zones);
          migrated = true;
        } else {
          const renameTerm = (txt?: string) =>
            typeof txt === 'string'
              ? txt.replace(/hire purchase/gi, 'Lipa Mdogo Mdogo').replace(/lipa pole pole/gi, 'Lipa Mdogo Mdogo')
              : txt;
          for (const plan of parsed.hirePurchasePlans) {
            const nextPolicy = renameTerm(plan.releasePolicy) ?? plan.releasePolicy;
            if (nextPolicy !== plan.releasePolicy) {
              plan.releasePolicy = nextPolicy;
              migrated = true;
            }
            for (const r of plan.receipts ?? []) {
              const rp = renameTerm(r.releasePolicy) ?? r.releasePolicy;
              if (rp !== r.releasePolicy) {
                r.releasePolicy = rp;
                migrated = true;
              }
            }
            for (const p of plan.payments ?? []) {
              if (p.note) {
                const pn = renameTerm(p.note) ?? p.note;
                if (pn !== p.note) {
                  p.note = pn;
                  migrated = true;
                }
              }
            }
            for (const e of plan.emailLogs ?? []) {
              const es = renameTerm(e.subject) ?? e.subject;
              if (es !== e.subject) {
                e.subject = es;
                migrated = true;
              }
            }
          }
        }
        // Replace old placeholder branch contact numbers with official enquiries line
        const oldPhones = new Set(['+254700111222', '+254700333444', '+254700555666']);
        for (const br of parsed.branches ?? []) {
          if (oldPhones.has(br.phone)) {
            br.phone = '+254701313210';
            migrated = true;
          }
        }
        const naivasPriceUpdates: Array<{
          name: string;
          oldSell: number;
          buy: number;
          sell: number;
          disc: number | null;
        }> = [
          { name: 'Apple Mangoes (Ngowe)', oldSell: 195, buy: 65, sell: 99, disc: null },
          { name: 'Vine Ripened Red Tomatoes', oldSell: 150, buy: 55, sell: 99, disc: 79 },
          { name: 'Red Bulb Onions', oldSell: 160, buy: 70, sell: 129, disc: 99 },
          { name: 'Organic Baby Carrots', oldSell: 110, buy: 42, sell: 70, disc: null },
          { name: 'Free-Range Whole Chicken', oldSell: 760, buy: 540, sell: 755, disc: null },
          { name: 'Brookside Fresh Whole Milk', oldSell: 65, buy: 60, sell: 85, disc: null },
          { name: 'Farm Fresh Kienyeji Eggs', oldSell: 560, buy: 410, sell: 519, disc: null },
          { name: 'Festive White Sliced Bread', oldSell: 68, buy: 48, sell: 65, disc: 62 },
          { name: 'Mwea Pishori Aromatic Rice', oldSell: 490, buy: 380, sell: 590, disc: 490 },
          { name: 'Jogoo Fortified Maize Meal', oldSell: 165, buy: 128, sell: 170, disc: null },
          { name: 'Pembe All-Purpose Wheat Flour', oldSell: 182, buy: 138, sell: 189, disc: 183 },
          { name: 'Cold-Pressed Passion & Mango Juice', oldSell: 265, buy: 175, sell: 249, disc: null },
          { name: 'Colgate Total Clean Toothpaste', oldSell: 225, buy: 168, sell: 250, disc: 239 },
          { name: '250L Double-Door Inverter Fridge', oldSell: 49500, buy: 36500, sell: 48995, disc: null },
          { name: 'Hot, Cold & Normal Water Dispenser', oldSell: 14500, buy: 7800, sell: 13995, disc: 9995 },
        ];
        const updateByName = new Map(naivasPriceUpdates.map((u) => [u.name, u]));
        for (const p of parsed.products ?? []) {
          const u = updateByName.get(p.name);
          if (u && p.sellingPrice === u.oldSell) {
            p.buyingPrice = u.buy;
            p.sellingPrice = u.sell;
            p.discountedPrice = u.disc;
            p.platformSource = 'Naivas Online Reference Rate';
            migrated = true;
          }
        }
        // Idempotently add new school, electronics & Kenya 2027 departments + SKUs to existing stores
        const schoolDeptCatIds = new Set((parsed.categories ?? []).map((c) => c.id));
        const newDeptIds = new Set([
          'cat-uniforms',
          'cat-lab',
          'cat-books',
          'cat-smart-tvs',
          'cat-woofers',
          'cat-cyber-cafe',
          'cat-energy',
          'cat-fashion',
          'cat-auto-office',
          'cat-wellness',
        ]);
        for (const c of INITIAL_CATEGORIES) {
          if (newDeptIds.has(c.id) && !schoolDeptCatIds.has(c.id)) {
            parsed.categories.push({ ...c });
            migrated = true;
          }
        }
        const schoolDeptSupIds = new Set((parsed.suppliers ?? []).map((s) => s.id));
        for (const sup of EXTENDED_SUPPLIERS) {
          if (!schoolDeptSupIds.has(sup.id)) {
            parsed.suppliers.push({ ...sup });
            migrated = true;
          }
        }
        const existingProductNames = new Set((parsed.products ?? []).map((p) => p.name.trim().toLowerCase()));
        for (const sp of buildSeedProducts()) {
          const key = sp.name.trim().toLowerCase();
          if (!existingProductNames.has(key)) {
            parsed.products.push(sp);
            existingProductNames.add(key);
            migrated = true;
          }
        }
        // Idempotently upgrade legacy generic aisle photos to dedicated Kenyan product photography
        for (const p of parsed.products ?? []) {
          const isLegacyImage =
            LEGACY_GENERIC_GROCERY_IMAGES.has(p.imageUrl) ||
            (p.categoryId === 'cat-baby' && LEGACY_GENERIC_BABY_IMAGES.has(p.imageUrl)) ||
            isLegacyLifestyleImage(p.categoryId, p.imageUrl);
          if (isLegacyImage) {
            const crispImg = resolveGroceryImage({
              categoryId: p.categoryId,
              subcategory: p.subcategory,
              name: p.name,
            });
            if (crispImg && crispImg !== p.imageUrl) {
              p.imageUrl = crispImg;
              migrated = true;
            }
          }
        }
        cachedState = parsed;
        if (migrated) persistStore();
        return cachedState;
      }
    }
  } catch (err) {
    if (bootDocument) throw err;
    // Fall back to fresh seed
  }
  cachedState = buildSeedState(hashPassword);
  ensureSecurityState(cachedState);
  persistStore();
  return cachedState;
}

export function persistStore(): void {
  if (!cachedState) return;
  if (pool) {
    queueDatabaseSave();
    return;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    try {
      fs.chmodSync(DATA_DIR, 0o700);
    } catch {
      // ignore chmod failures on restricted filesystems
    }
    const serializable = serializableState();

    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(serializable, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, DATA_FILE);
    try {
      fs.chmodSync(DATA_FILE, 0o600);
    } catch {
      // ignore chmod failures
    }
  } catch {
    // In read-only sandboxes keep in-memory state alive
  }
}

export function resetDemoStore(): DatabaseState {
  const prevSecurity = cachedState?.security ?? defaultSecurityState();
  cachedState = buildSeedState(hashPassword);
  // Preserve claimed admin password & tokenVersion across demo data resets
  cachedState.security = { ...prevSecurity };
  persistStore();
  return cachedState;
}

export function clearDemoOrdersAndRecords(): DatabaseState {
  const store = getStore();
  store.orders = store.orders.filter((o) => !o.isDemoData);
  store.payments = store.payments.filter((p) => !p.isDemoData);
  store.demoCleared = true;
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actor: 'Administrator',
    role: 'Super Administrator',
    action: 'DEMO_DATA_CLEARED',
    entity: 'Orders & Payments',
    details: 'Cleared demonstration orders and payment records while preserving catalogue and configuration.',
    createdAt: new Date().toISOString(),
  });
  persistStore();
  return store;
}

export function addAuditLog(actor: string, role: string, action: string, entity: string, details: string): void {
  const store = getStore();
  store.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    actor,
    role,
    action,
    entity,
    details,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs = store.auditLogs.slice(0, 200);
  }
}
