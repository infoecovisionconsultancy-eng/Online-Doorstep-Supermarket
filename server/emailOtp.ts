import process from 'node:process';
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  evaluateOtpChallengeStatus,
  getResendCooldownSeconds,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
} from '../src/utils/otp';

export type EmailOtpProviderMode = 'resend' | 'smtp' | 'preview' | 'unconfigured';
export type PublicSignupMode = 'otp' | 'preview' | 'direct' | 'blocked';

export interface EmailStatusSummary {
  mode: EmailOtpProviderMode;
  liveDeliveryReady: boolean;
  signupMode: PublicSignupMode;
  emailRequired: boolean;
  fromAddressConfigured: boolean;
  smtpHostResolved: string | null;
  missingEnvVars: string[];
}

export interface PendingSignupChallenge {
  challengeId: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
  resendCount: number;
  createdAtMs: number;
  lastSentAtMs: number;
  expiresAtMs: number;
}

const OTP_SIGNING_KEY = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

// Pending OTP challenges live strictly in server memory (no plaintext OTPs or unverified accounts on disk).
const challengesById = new Map<string, PendingSignupChallenge>();
const challengeIdByEmail = new Map<string, string>();

const MAX_PENDING_CHALLENGES = 2000;

export function escapeEmailHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const escapeHtml = escapeEmailHtml;

export function resolveSmtpSettings(env: NodeJS.ProcessEnv = process.env): {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
} | null {
  const user = (env.SMTP_USER || '').trim();
  const pass = (env.SMTP_PASS || '').trim();
  if (!user || !pass) return null;

  let host = (env.SMTP_HOST || '').trim();
  if (!host && /@(gmail|googlemail)\.com$/i.test(user)) {
    host = 'smtp.gmail.com';
  }
  if (!host) return null;

  const port = Number(env.SMTP_PORT) || 587;
  const secure = env.SMTP_SECURE === 'true' || port === 465;
  return { host, port, secure, user, pass };
}

export function getEmailOtpProviderMode(env: NodeJS.ProcessEnv = process.env): EmailOtpProviderMode {
  if (env.RESEND_API_KEY?.trim()) return 'resend';
  if (resolveSmtpSettings(env)) return 'smtp';
  if (env.NODE_ENV !== 'production' && env.OTP_EMAIL_REQUIRED !== 'true') {
    return 'preview';
  }
  return 'unconfigured';
}

export function getPublicSignupMode(env: NodeJS.ProcessEnv = process.env): {
  signupMode: PublicSignupMode;
  emailRequired: boolean;
} {
  const emailRequired = env.OTP_EMAIL_REQUIRED === 'true';
  const mode = getEmailOtpProviderMode(env);
  if (mode === 'resend' || mode === 'smtp') {
    return { signupMode: 'otp', emailRequired: true };
  }
  if (mode === 'preview') {
    return { signupMode: 'preview', emailRequired: false };
  }
  return { signupMode: emailRequired ? 'blocked' : 'direct', emailRequired };
}

export function getEmailStatusSummary(env: NodeJS.ProcessEnv = process.env): EmailStatusSummary {
  const mode = getEmailOtpProviderMode(env);
  const smtp = resolveSmtpSettings(env);
  const { signupMode, emailRequired } = getPublicSignupMode(env);
  const liveDeliveryReady = mode === 'resend' || mode === 'smtp';
  const missingEnvVars = liveDeliveryReady
    ? []
    : ['RESEND_API_KEY (or SMTP_USER + SMTP_PASS, plus SMTP_HOST for non-Gmail)'];

  return {
    mode,
    liveDeliveryReady,
    signupMode,
    emailRequired,
    fromAddressConfigured: Boolean(env.EMAIL_FROM?.trim() || env.SMTP_USER?.trim()),
    smtpHostResolved: smtp ? smtp.host : null,
    missingEnvVars,
  };
}

async function dispatchEmailMessage(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  purpose: 'otp' | 'transactional';
}): Promise<{ deliveryMode: 'email' | 'preview'; error?: string }> {
  const mode = getEmailOtpProviderMode();
  const from =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'Online Doorstep Supermarket <no-reply@doorstep.co.ke>';

  if (mode === 'unconfigured') {
    return {
      deliveryMode: 'email',
      error:
        input.purpose === 'otp'
          ? 'Email verification is temporarily unavailable. Please try again shortly or call +254701313210.'
          : 'Email delivery is not active yet. Configure RESEND_API_KEY or SMTP credentials on the server.',
    };
  }

  if (mode === 'preview') {
    return { deliveryMode: 'preview' };
  }

  if (mode === 'resend') {
    try {
      const apiKey = process.env.RESEND_API_KEY!.trim();
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });
      if (!resp.ok) {
        console.error(`Resend email delivery failed with status ${resp.status}`);
        return {
          deliveryMode: 'email',
          error:
            resp.status === 403
              ? 'Email sender domain is not verified yet. Please verify EMAIL_FROM in your email provider.'
              : 'Could not send email right now. Please try again shortly.',
        };
      }
      return { deliveryMode: 'email' };
    } catch {
      console.error('Resend email delivery encountered a network error');
      return { deliveryMode: 'email', error: 'Could not reach the email delivery service. Please try again.' };
    }
  }

  const smtp = resolveSmtpSettings();
  if (!smtp) {
    return { deliveryMode: 'email', error: 'SMTP email settings are incomplete.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 12_000,
    });
    await transporter.sendMail({
      from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { deliveryMode: 'email' };
  } catch {
    console.error('SMTP email delivery failed');
    return { deliveryMode: 'email', error: 'Could not send email via SMTP. Please check email settings or try again.' };
  }
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ deliveryMode: 'email' | 'preview'; error?: string }> {
  return dispatchEmailMessage({ ...input, purpose: 'transactional' });
}

function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function computeOtpHash(challengeId: string, email: string, otp: string): string {
  return crypto
    .createHmac('sha256', OTP_SIGNING_KEY)
    .update(`${challengeId}:${email.toLowerCase()}:${otp}`, 'utf8')
    .digest('hex');
}

function verifyOtpHash(challengeId: string, email: string, candidateOtp: string, storedHex: string): boolean {
  const actual = Buffer.from(computeOtpHash(challengeId, email, candidateOtp), 'hex');
  const expected = Buffer.from(storedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function pruneExpiredChallenges(nowMs: number = Date.now()): void {
  for (const [id, ch] of challengesById) {
    if (nowMs >= ch.expiresAtMs) {
      challengesById.delete(id);
      if (challengeIdByEmail.get(ch.email) === id) {
        challengeIdByEmail.delete(ch.email);
      }
    }
  }
  if (challengesById.size > MAX_PENDING_CHALLENGES) {
    const oldest = [...challengesById.values()].sort((a, b) => a.createdAtMs - b.createdAtMs);
    const excess = challengesById.size - MAX_PENDING_CHALLENGES;
    for (let i = 0; i < excess; i++) {
      const ch = oldest[i];
      challengesById.delete(ch.challengeId);
      if (challengeIdByEmail.get(ch.email) === ch.challengeId) {
        challengeIdByEmail.delete(ch.email);
      }
    }
  }
}

function buildOtpEmailContent(fullName: string, otp: string): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(fullName);
  const safeOtp = escapeHtml(otp);
  const minutes = Math.round(OTP_TTL_MS / 60_000);
  const subject = `${otp} is your Online Doorstep Supermarket verification code`;
  const text = [
    `Hello ${fullName},`,
    '',
    `Your Online Doorstep Supermarket verification code is: ${otp}`,
    '',
    `This code expires in ${minutes} minutes and can only be used once.`,
    'If you did not try to create an account, you can safely ignore this email.',
    '',
    'Online Doorstep Supermarket',
  ].join('\n');

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f8faf8; color: #0f172a;">
    <div style="background: #ffffff; border: 1px solid #e0e7e2; border-radius: 14px; overflow: hidden;">
      <div style="background: #14452f; padding: 20px 24px;">
        <p style="margin: 0; font-size: 18px; font-weight: 700; color: #ffffff;">Online Doorstep Supermarket</p>
        <p style="margin: 4px 0 0; font-size: 12px; color: #cce6d8;">Email Verification</p>
      </div>
      <div style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin: 0 0 18px; font-size: 14px; color: #475569; line-height: 1.5;">
          Enter the 6-digit one-time verification code below to finish creating your customer account.
        </p>
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 16px; text-align: center; margin: 0 0 18px;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #047857;">${safeOtp}</span>
        </div>
        <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
          This code expires in <strong>${minutes} minutes</strong> and can only be used once. Do not share it with anyone.
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          If you did not request this account, you can safely ignore this message.
        </p>
      </div>
    </div>
  </div>`;

  return { subject, text, html };
}

export async function dispatchOtpEmail(
  toEmail: string,
  fullName: string,
  otp: string
): Promise<{ deliveryMode: 'email' | 'preview'; previewOtp?: string; error?: string }> {
  const mode = getEmailOtpProviderMode();
  if (mode === 'preview') {
    return { deliveryMode: 'preview', previewOtp: otp };
  }

  const content = buildOtpEmailContent(fullName, otp);
  return dispatchEmailMessage({
    to: toEmail,
    subject: content.subject,
    text: content.text,
    html: content.html,
    purpose: 'otp',
  });
}

export async function createOrReplaceSignupChallenge(input: {
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
}): Promise<
  | {
      ok: true;
      challengeId: string;
      expiresAt: string;
      resendAvailableInSeconds: number;
      deliveryMode: 'email' | 'preview';
      previewOtp?: string;
    }
  | { ok: false; status: number; error: string }
> {
  const now = Date.now();
  pruneExpiredChallenges(now);

  const emailLower = input.email.trim().toLowerCase();
  const prevId = challengeIdByEmail.get(emailLower);
  if (prevId) {
    const prev = challengesById.get(prevId);
    if (prev) {
      const wait = getResendCooldownSeconds(prev.lastSentAtMs, now, OTP_RESEND_COOLDOWN_MS);
      if (wait > 0) {
        return {
          ok: false,
          status: 429,
          error: `Please wait ${wait}s before requesting another verification code.`,
        };
      }
      challengesById.delete(prevId);
    }
    challengeIdByEmail.delete(emailLower);
  }

  const challengeId = `otp-${crypto.randomBytes(16).toString('base64url')}`;
  const otp = generateSixDigitOtp();
  const dispatched = await dispatchOtpEmail(emailLower, input.fullName, otp);
  if (dispatched.error) {
    return { ok: false, status: 503, error: dispatched.error };
  }

  const challenge: PendingSignupChallenge = {
    challengeId,
    fullName: input.fullName,
    email: emailLower,
    phone: input.phone,
    passwordHash: input.passwordHash,
    otpHash: computeOtpHash(challengeId, emailLower, otp),
    attempts: 0,
    resendCount: 0,
    createdAtMs: now,
    lastSentAtMs: now,
    expiresAtMs: now + OTP_TTL_MS,
  };

  challengesById.set(challengeId, challenge);
  challengeIdByEmail.set(emailLower, challengeId);

  return {
    ok: true,
    challengeId,
    expiresAt: new Date(challenge.expiresAtMs).toISOString(),
    resendAvailableInSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    deliveryMode: dispatched.deliveryMode,
    ...(dispatched.previewOtp ? { previewOtp: dispatched.previewOtp } : {}),
  };
}

export async function resendSignupChallengeOtp(input: {
  challengeId?: string;
  email: string;
}): Promise<
  | {
      ok: true;
      challengeId: string;
      expiresAt: string;
      resendAvailableInSeconds: number;
      deliveryMode: 'email' | 'preview';
      previewOtp?: string;
    }
  | { ok: false; status: number; error: string }
> {
  const now = Date.now();
  pruneExpiredChallenges(now);

  const emailLower = input.email.trim().toLowerCase();
  const id = input.challengeId || challengeIdByEmail.get(emailLower);
  const challenge = id ? challengesById.get(id) : undefined;
  if (!challenge || challenge.email !== emailLower) {
    return {
      ok: false,
      status: 404,
      error: 'Your verification session expired. Please submit your signup details again.',
    };
  }
  if (challenge.resendCount >= OTP_MAX_RESENDS) {
    challengesById.delete(challenge.challengeId);
    challengeIdByEmail.delete(emailLower);
    return {
      ok: false,
      status: 429,
      error: 'Maximum resend limit reached. Please start a fresh signup request.',
    };
  }
  const wait = getResendCooldownSeconds(challenge.lastSentAtMs, now, OTP_RESEND_COOLDOWN_MS);
  if (wait > 0) {
    return {
      ok: false,
      status: 429,
      error: `Please wait ${wait}s before requesting another code.`,
    };
  }

  const otp = generateSixDigitOtp();
  const dispatched = await dispatchOtpEmail(emailLower, challenge.fullName, otp);
  if (dispatched.error) {
    return { ok: false, status: 503, error: dispatched.error };
  }

  challenge.otpHash = computeOtpHash(challenge.challengeId, emailLower, otp);
  challenge.attempts = 0;
  challenge.resendCount += 1;
  challenge.lastSentAtMs = now;
  challenge.expiresAtMs = now + OTP_TTL_MS;

  return {
    ok: true,
    challengeId: challenge.challengeId,
    expiresAt: new Date(challenge.expiresAtMs).toISOString(),
    resendAvailableInSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    deliveryMode: dispatched.deliveryMode,
    ...(dispatched.previewOtp ? { previewOtp: dispatched.previewOtp } : {}),
  };
}

export function verifyAndConsumeSignupOtp(input: {
  challengeId?: string;
  email: string;
  otp: string;
}):
  | { ok: true; signup: { fullName: string; email: string; phone: string; passwordHash: string } }
  | { ok: false; status: number; error: string } {
  const now = Date.now();
  pruneExpiredChallenges(now);

  const emailLower = input.email.trim().toLowerCase();
  const id = input.challengeId || challengeIdByEmail.get(emailLower);
  const challenge = id ? challengesById.get(id) : undefined;
  if (!challenge || challenge.email !== emailLower) {
    return {
      ok: false,
      status: 400,
      error: 'No active verification code found for this email. Please request a new code.',
    };
  }

  const status = evaluateOtpChallengeStatus(
    { expiresAtMs: challenge.expiresAtMs, attempts: challenge.attempts, maxAttempts: OTP_MAX_ATTEMPTS },
    now
  );
  if (status === 'expired') {
    challengesById.delete(challenge.challengeId);
    challengeIdByEmail.delete(emailLower);
    return {
      ok: false,
      status: 400,
      error: 'That verification code has expired. Please request a new code.',
    };
  }
  if (status === 'locked') {
    challengesById.delete(challenge.challengeId);
    challengeIdByEmail.delete(emailLower);
    return {
      ok: false,
      status: 429,
      error: 'Too many incorrect attempts. Please request a new verification code.',
    };
  }

  const match = verifyOtpHash(challenge.challengeId, emailLower, input.otp.trim(), challenge.otpHash);
  if (!match) {
    challenge.attempts += 1;
    const remaining = OTP_MAX_ATTEMPTS - challenge.attempts;
    if (remaining <= 0) {
      challengesById.delete(challenge.challengeId);
      challengeIdByEmail.delete(emailLower);
      return {
        ok: false,
        status: 429,
        error: 'Too many incorrect attempts. Please request a new verification code.',
      };
    }
    return {
      ok: false,
      status: 400,
      error: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    };
  }

  // Single-use consume
  challengesById.delete(challenge.challengeId);
  if (challengeIdByEmail.get(emailLower) === challenge.challengeId) {
    challengeIdByEmail.delete(emailLower);
  }

  return {
    ok: true,
    signup: {
      fullName: challenge.fullName,
      email: challenge.email,
      phone: challenge.phone,
      passwordHash: challenge.passwordHash,
    },
  };
}
