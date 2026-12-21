import { normalizeKenyanPhone } from './commerce';

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60_000;
export const OTP_RESEND_COOLDOWN_MS = 60_000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_RESENDS = 3;

export interface SignupValidationInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword?: string;
}

export type SignupValidationResult =
  | { ok: true; fullName: string; email: string; phone: string }
  | { ok: false; error: string };

/**
 * Strips non-numeric characters and caps the OTP input at 6 digits.
 */
export function normalizeOtpInput(raw: string): string {
  return String(raw ?? '').replace(/\D/g, '').slice(0, OTP_LENGTH);
}

/**
 * Checks whether a trimmed verification code consists of exactly 6 ASCII digits.
 */
export function isValidOtpFormat(code: string): boolean {
  return /^\d{6}$/.test(String(code ?? '').trim());
}

/**
 * Masks an email address for display during verification (e.g. am***@doorstep.co.ke).
 */
export function maskEmail(email: string): string {
  const clean = String(email ?? '').trim().toLowerCase();
  const at = clean.indexOf('@');
  if (at <= 0 || at === clean.length - 1) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

/**
 * Basic email syntax check shared across client and server validation.
 */
export function isValidEmailAddress(email: string): boolean {
  const clean = String(email ?? '').trim();
  if (clean.length < 5 || clean.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

/**
 * Validates customer signup fields before issuing an email OTP.
 */
export function validateCustomerSignupInput(input: SignupValidationInput): SignupValidationResult {
  const fullName = String(input.fullName ?? '').trim();
  const email = String(input.email ?? '').trim().toLowerCase();
  const phoneRaw = String(input.phone ?? '').trim();
  const password = String(input.password ?? '');

  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, error: 'Enter your full name (2 to 100 characters).' };
  }
  if (!isValidEmailAddress(email)) {
    return { ok: false, error: 'Enter a valid email address to receive your OTP code.' };
  }
  const phone = normalizeKenyanPhone(phoneRaw);
  if (!phone) {
    return { ok: false, error: 'Enter a valid Kenyan mobile number (e.g. 0712 345 678).' };
  }
  if (password.length < 6 || password.length > 100) {
    return { ok: false, error: 'Create a password with at least 6 characters.' };
  }
  if (input.confirmPassword !== undefined && password !== input.confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }
  return { ok: true, fullName, email, phone };
}

/**
 * Returns remaining whole seconds before another OTP email can be resent.
 */
export function getResendCooldownSeconds(
  lastSentAtMs: number,
  nowMs: number = Date.now(),
  cooldownMs: number = OTP_RESEND_COOLDOWN_MS
): number {
  const elapsed = nowMs - lastSentAtMs;
  if (elapsed >= cooldownMs) return 0;
  return Math.max(0, Math.ceil((cooldownMs - elapsed) / 1000));
}

/**
 * Evaluates whether a pending OTP challenge can still accept verification attempts.
 */
export function evaluateOtpChallengeStatus(
  state: { expiresAtMs: number; attempts: number; maxAttempts?: number },
  nowMs: number = Date.now()
): 'active' | 'expired' | 'locked' {
  const maxAttempts = state.maxAttempts ?? OTP_MAX_ATTEMPTS;
  if (nowMs >= state.expiresAtMs) return 'expired';
  if (state.attempts >= maxAttempts) return 'locked';
  return 'active';
}
