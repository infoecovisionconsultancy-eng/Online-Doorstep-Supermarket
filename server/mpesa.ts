import process from 'node:process';
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';

export type MpesaEnvironment = 'sandbox' | 'production';
export type MpesaTransactionType = 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';

export interface MpesaConfig {
  environment: MpesaEnvironment;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  transactionType: MpesaTransactionType;
  partyB: string;
  callbackToken: string;
}

export interface MpesaStatusSummary {
  configured: boolean;
  liveReady: boolean;
  environment: MpesaEnvironment;
  transactionType: MpesaTransactionType;
  shortcodeConfigured: boolean;
  callbackConfigured: boolean;
  callbackTokenProtected: boolean;
  missingEnvVars: string[];
}

export interface StkPushRequestInput {
  phone: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
}

export interface StkPushResult {
  ok: boolean;
  mode: 'live' | 'sandbox';
  checkoutRequestId: string;
  merchantRequestId?: string;
  customerMessage?: string;
  error?: string;
}

export interface ParsedMpesaCallback {
  checkoutRequestId: string;
  merchantRequestId?: string;
  resultCode: number;
  resultDesc: string;
  receiptNumber: string | null;
  amount: number | null;
  phoneNumber: string | null;
}

export function getMpesaConfig(env: NodeJS.ProcessEnv = process.env): MpesaConfig {
  const environment: MpesaEnvironment = env.MPESA_ENV === 'production' ? 'production' : 'sandbox';
  const transactionType: MpesaTransactionType =
    env.MPESA_TRANSACTION_TYPE === 'CustomerBuyGoodsOnline'
      ? 'CustomerBuyGoodsOnline'
      : 'CustomerPayBillOnline';
  const shortcode = (env.MPESA_SHORTCODE || '').trim();
  const partyB = (env.MPESA_TILL_NUMBER || shortcode).trim();

  return {
    environment,
    consumerKey: (env.MPESA_CONSUMER_KEY || '').trim(),
    consumerSecret: (env.MPESA_CONSUMER_SECRET || '').trim(),
    shortcode,
    passkey: (env.MPESA_PASSKEY || '').trim(),
    callbackUrl: (env.MPESA_CALLBACK_URL || '').trim(),
    transactionType,
    partyB,
    callbackToken: (env.MPESA_CALLBACK_TOKEN || '').trim(),
  };
}

export function getMpesaStatusSummary(env: NodeJS.ProcessEnv = process.env): MpesaStatusSummary {
  const cfg = getMpesaConfig(env);
  const missingEnvVars: string[] = [];
  if (!cfg.consumerKey) missingEnvVars.push('MPESA_CONSUMER_KEY');
  if (!cfg.consumerSecret) missingEnvVars.push('MPESA_CONSUMER_SECRET');
  if (!cfg.shortcode) missingEnvVars.push('MPESA_SHORTCODE');
  if (!cfg.passkey) missingEnvVars.push('MPESA_PASSKEY');
  if (!cfg.callbackUrl) missingEnvVars.push('MPESA_CALLBACK_URL');
  const configured = missingEnvVars.length === 0;
  return {
    configured,
    liveReady: configured && cfg.environment === 'production' && cfg.callbackUrl.startsWith('https://'),
    environment: cfg.environment,
    transactionType: cfg.transactionType,
    shortcodeConfigured: Boolean(cfg.shortcode),
    callbackConfigured: Boolean(cfg.callbackUrl),
    callbackTokenProtected: Boolean(cfg.callbackToken),
    missingEnvVars,
  };
}

export function formatMpesaMsisdn(phone: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export function formatDarajaTimestamp(date: Date = new Date()): string {
  // East Africa Time (UTC+3) timestamp YYYYMMDDHHMMSS expected by Safaricom Daraja
  const eat = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    eat.getUTCFullYear(),
    pad(eat.getUTCMonth() + 1),
    pad(eat.getUTCDate()),
    pad(eat.getUTCHours()),
    pad(eat.getUTCMinutes()),
    pad(eat.getUTCSeconds()),
  ].join('');
}

export function buildDarajaPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`, 'utf8').toString('base64');
}

export function verifyCallbackToken(expectedToken: string, providedToken: string | undefined): boolean {
  if (!expectedToken) return true;
  if (!providedToken) return false;
  const a = Buffer.from(expectedToken, 'utf8');
  const b = Buffer.from(providedToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function appendCallbackToken(callbackUrl: string, token: string): string {
  if (!token) return callbackUrl;
  const sep = callbackUrl.includes('?') ? '&' : '?';
  return `${callbackUrl}${sep}token=${encodeURIComponent(token)}`;
}

export function parseMpesaCallbackBody(body: unknown): ParsedMpesaCallback | null {
  if (!body || typeof body !== 'object') return null;
  const rec = body as Record<string, unknown>;
  const stk =
    rec.Body && typeof rec.Body === 'object'
      ? ((rec.Body as Record<string, unknown>).stkCallback as Record<string, unknown> | undefined)
      : undefined;

  if (stk && typeof stk === 'object') {
    const checkoutRequestId = typeof stk.CheckoutRequestID === 'string' ? stk.CheckoutRequestID.trim() : '';
    const resultCode = Number(stk.ResultCode);
    if (!checkoutRequestId || !Number.isFinite(resultCode)) return null;
    const resultDesc = typeof stk.ResultDesc === 'string' ? stk.ResultDesc : 'Daraja callback received';
    const merchantRequestId =
      typeof stk.MerchantRequestID === 'string' ? stk.MerchantRequestID.trim() : undefined;

    let receiptNumber: string | null = null;
    let amount: number | null = null;
    let phoneNumber: string | null = null;
    const meta =
      stk.CallbackMetadata && typeof stk.CallbackMetadata === 'object'
        ? (stk.CallbackMetadata as Record<string, unknown>).Item
        : undefined;
    if (Array.isArray(meta)) {
      for (const entry of meta) {
        if (!entry || typeof entry !== 'object') continue;
        const { Name, Value } = entry as { Name?: unknown; Value?: unknown };
        if (Name === 'MpesaReceiptNumber' && (typeof Value === 'string' || typeof Value === 'number')) {
          receiptNumber = String(Value).trim();
        } else if (Name === 'Amount' && Number.isFinite(Number(Value))) {
          amount = Number(Value);
        } else if (Name === 'PhoneNumber' && (typeof Value === 'string' || typeof Value === 'number')) {
          phoneNumber = String(Value).trim();
        }
      }
    }
    return {
      checkoutRequestId,
      merchantRequestId,
      resultCode,
      resultDesc,
      receiptNumber,
      amount,
      phoneNumber,
    };
  }

  // Fallback for sandbox test webhook shape
  const ref = typeof rec.reference === 'string' ? rec.reference.trim() : '';
  if (!ref) return null;
  return {
    checkoutRequestId: ref,
    resultCode: Number(rec.resultCode ?? 0),
    resultDesc: typeof rec.resultDesc === 'string' ? rec.resultDesc : 'Webhook received',
    receiptNumber: typeof rec.receiptNumber === 'string' ? rec.receiptNumber.trim() : null,
    amount: rec.amount !== undefined && Number.isFinite(Number(rec.amount)) ? Number(rec.amount) : null,
    phoneNumber: null,
  };
}

export function isAmountMatched(expectedAmount: number, callbackAmount: number | null): boolean {
  if (callbackAmount === null) return true;
  return Math.abs(Math.round(expectedAmount) - Math.round(callbackAmount)) <= 1;
}

function getBaseUrl(environment: MpesaEnvironment): string {
  return environment === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

export async function fetchDarajaAccessToken(config: MpesaConfig): Promise<string> {
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`, 'utf8').toString('base64');
  const url = `${getBaseUrl(config.environment)}/oauth/v1/generate?grant_type=client_credentials`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}` },
  });
  if (!res.ok) {
    throw new Error(`Daraja OAuth failed (${res.status}). Check MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET.`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error('Daraja OAuth response did not include access_token.');
  }
  return data.access_token;
}

export async function initiateDarajaStkPush(
  input: StkPushRequestInput,
  env: NodeJS.ProcessEnv = process.env
): Promise<StkPushResult> {
  const status = getMpesaStatusSummary(env);
  if (!status.configured) {
    return {
      ok: true,
      mode: 'sandbox',
      checkoutRequestId: `SBX-MPESA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      customerMessage: 'Sandbox mode: configure Safaricom Daraja server environment variables for live STK Push.',
    };
  }

  const msisdn = formatMpesaMsisdn(input.phone);
  if (!msisdn) {
    return {
      ok: false,
      mode: 'live',
      checkoutRequestId: '',
      error: 'Enter a valid Kenyan Safaricom number (e.g. 0712345678 or 254712345678).',
    };
  }

  const amount = Math.max(1, Math.round(input.amount));
  const config = getMpesaConfig(env);
  const timestamp = formatDarajaTimestamp();
  const password = buildDarajaPassword(config.shortcode, config.passkey, timestamp);

  try {
    const token = await fetchDarajaAccessToken(config);
    const payload = {
      BusinessShortCode: config.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amount,
      PartyA: msisdn,
      PartyB: config.partyB,
      PhoneNumber: msisdn,
      CallBackURL: appendCallbackToken(config.callbackUrl, config.callbackToken),
      AccountReference: input.accountReference.replace(/[^A-Za-z0-9\- ]/g, '').slice(0, 12) || 'DOORSTEP',
      TransactionDesc: input.transactionDesc.replace(/[^A-Za-z0-9\- ]/g, '').slice(0, 13) || 'OrderPay',
    };

    const res = await fetch(`${getBaseUrl(config.environment)}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await res.json()) as {
      CheckoutRequestID?: string;
      MerchantRequestID?: string;
      CustomerMessage?: string;
      errorMessage?: string;
      ResponseCode?: string;
      ResponseDescription?: string;
    };

    if (!res.ok || body.ResponseCode !== '0' || !body.CheckoutRequestID) {
      return {
        ok: false,
        mode: 'live',
        checkoutRequestId: '',
        error: body.errorMessage || body.ResponseDescription || `Daraja STK Push rejected (${res.status}).`,
      };
    }

    return {
      ok: true,
      mode: 'live',
      checkoutRequestId: body.CheckoutRequestID,
      merchantRequestId: body.MerchantRequestID,
      customerMessage: body.CustomerMessage || 'M-Pesa prompt sent to your phone. Enter your PIN to pay.',
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'live',
      checkoutRequestId: '',
      error: err instanceof Error ? err.message : 'Unable to reach Safaricom Daraja API.',
    };
  }
}
