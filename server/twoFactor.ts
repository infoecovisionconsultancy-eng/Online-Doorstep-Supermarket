import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import type { Express, Request } from 'express';
import { pool, recentBlocked, redis } from './infra';
import { createRateLimiter } from './rateLimit';
import {
  addAuditLog,
  decryptSensitiveField,
  encryptSensitiveField,
  getDataEncryptionKey,
  getEnvAdminPassword,
  getStore,
  persistStore,
  type SessionPayload,
} from './store';
import { base32Encode, verifyTotp } from './totp';
import type { StaffRole } from '../src/shared/types';

const hashCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

export function hasTwoFactor(userId: string): boolean {
  return Boolean(getStore().security.totp?.[userId]?.enabled);
}

/** Second step of sign-in. 'ok' when the user has not turned it on. */
export function checkSecondFactor(userId: string, input: unknown): 'ok' | 'required' | 'invalid' {
  const entry = getStore().security.totp?.[userId];
  if (!entry?.enabled) return 'ok';
  const code = String(input || '').replace(/[\s-]/g, '').toLowerCase();
  if (!code) return 'required';

  const step = verifyTotp(decryptSensitiveField(entry.secret), code, entry.lastStep);
  if (step !== null) {
    entry.lastStep = step;
    persistStore();
    return 'ok';
  }
  const recovery = entry.recovery.indexOf(hashCode(code));
  if (recovery >= 0) {
    entry.recovery.splice(recovery, 1);
    persistStore();
    return 'ok';
  }
  return 'invalid';
}

export function registerSecurityRoutes(
  app: Express,
  opts: { issueToken: (session: SessionPayload) => string }
) {
  const codeRateLimit = createRateLimiter('admin-2fa', 15, 15 * 60_000);

  /** Turning two-step sign-in on or off signs out every other session. */
  const rotate = (session: SessionPayload, action: string, details: string) => {
    getStore().security.tokenVersion += 1;
    addAuditLog(session.fullName, session.role as StaffRole, action, 'Admin Dashboard', details);
    persistStore();
    return opts.issueToken(session);
  };

  app.get('/api/admin/security/overview', async (req: Request, res) => {
    const session = req.session!;
    const entry = getStore().security.totp?.[session.userId];
    const encrypted = Boolean(getDataEncryptionKey());
    const checks = [
      { label: 'Two-step sign-in for your account', ok: Boolean(entry?.enabled), fix: 'Turn it on below.' },
      { label: 'Layer 1: sensitive fields encrypted', ok: encrypted, fix: 'Set DATA_ENCRYPTION_KEY.' },
      { label: 'Layer 2: whole database record encrypted', ok: encrypted && Boolean(pool), fix: 'Needs Postgres and DATA_ENCRYPTION_KEY.' },
      { label: 'Data stored in Postgres', ok: Boolean(pool), fix: 'Set DATABASE_URL.' },
      { label: 'Attack limits shared through Redis', ok: redis?.status === 'ready', fix: 'Set REDIS_URL.' },
      { label: 'Fixed session signing secret', ok: Boolean(process.env.SESSION_SECRET?.trim()), fix: 'Set SESSION_SECRET.' },
      {
        label: 'Admin password is set',
        ok: Boolean(getEnvAdminPassword() || getStore().security.adminPasswordHash),
        fix: 'Set an admin password.',
      },
    ];
    res.json({
      checks,
      twoFactor: Boolean(entry?.enabled),
      recoveryLeft: entry?.enabled ? entry.recovery.length : 0,
      blocked: ['Super Administrator', 'Store Owner'].includes(session.role) ? await recentBlocked() : [],
    });
  });

  app.post('/api/admin/security/2fa/setup', codeRateLimit, (req: Request, res) => {
    const session = req.session!;
    if (hasTwoFactor(session.userId)) {
      res.status(409).json({ error: 'Two-step sign-in is already on.' });
      return;
    }
    const secret = base32Encode(crypto.randomBytes(20));
    const security = getStore().security;
    security.totp = {
      ...security.totp,
      [session.userId]: { secret: encryptSensitiveField(secret), enabled: false, recovery: [], lastStep: 0 },
    };
    persistStore();
    const label = encodeURIComponent(`Doorstep Supermarket:${session.email}`);
    res.json({ secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=Doorstep%20Supermarket` });
  });

  app.post('/api/admin/security/2fa/enable', codeRateLimit, (req: Request, res) => {
    const session = req.session!;
    const entry = getStore().security.totp?.[session.userId];
    const step = entry && !entry.enabled
      ? verifyTotp(decryptSensitiveField(entry.secret), String(req.body?.code || '').trim())
      : null;
    if (!entry || step === null) {
      res.status(400).json({ error: 'That code did not match. Check the app and try the newest code.' });
      return;
    }
    const recovery = Array.from({ length: 8 }, () => Buffer.from(crypto.randomBytes(5)).toString('hex'));
    Object.assign(entry, { enabled: true, lastStep: step, recovery: recovery.map(hashCode) });
    const token = rotate(session, 'SECURITY_2FA_ENABLED', 'Two-step sign-in turned on.');
    res.json({ token, recovery });
  });

  app.post('/api/admin/security/2fa/disable', codeRateLimit, (req: Request, res) => {
    const session = req.session!;
    if (!hasTwoFactor(session.userId) || checkSecondFactor(session.userId, req.body?.code) !== 'ok') {
      res.status(400).json({ error: 'Enter a current code or a recovery code.' });
      return;
    }
    delete getStore().security.totp![session.userId];
    res.json({ token: rotate(session, 'SECURITY_2FA_DISABLED', 'Two-step sign-in turned off.') });
  });
}
