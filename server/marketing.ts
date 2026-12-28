import type { Express, Request, RequestHandler } from 'express';
import { z } from 'zod';
import { addAuditLog, getStore, persistStore } from './store';
import { normalizeKenyanPhone } from '../src/utils/commerce';
import type { StaffRole } from '../src/shared/types';

/** Bulk SMS through Africa's Talking. SMS reaches every Kenyan phone, with or without data. */
const SENDER_ROLES: StaffRole[] = ['Super Administrator', 'Store Owner', 'General Manager'];
const OPT_OUT = ' Stop: turn off offers in your account.';
const BATCH = 500;

function config() {
  const username = (process.env.AT_USERNAME || '').trim();
  const apiKey = (process.env.AT_API_KEY || '').trim();
  const senderId = (process.env.AT_SENDER_ID || '').trim();
  const missing = [!username && 'AT_USERNAME', !apiKey && 'AT_API_KEY'].filter(Boolean) as string[];
  return { username, apiKey, senderId, missing, sandbox: username === 'sandbox' };
}

/** Only customers who agreed to both marketing and SMS (Kenya Data Protection Act consent). */
function audience(): string[] {
  const phones = getStore()
    .customers.filter((c) => c.marketingOptIn && c.smsOptIn)
    .map((c) => normalizeKenyanPhone(c.phone))
    .filter((p): p is string => Boolean(p));
  return [...new Set(phones)];
}

async function sendBatch(to: string[], message: string): Promise<number> {
  const { username, apiKey, senderId, sandbox } = config();
  const host = sandbox ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
  const body = new URLSearchParams({ username, to: to.join(','), message });
  if (senderId) body.set('from', senderId);
  const res = await fetch(`https://${host}/version1/messaging`, {
    method: 'POST',
    headers: { apiKey, Accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Africa's Talking refused the request (${res.status}). Check the username and API key.`);
  const data = (await res.json()) as { SMSMessageData?: { Recipients?: { statusCode: number }[] } };
  // 100 Processed, 101 Sent, 102 Queued
  return (data.SMSMessageData?.Recipients || []).filter((r) => r.statusCode >= 100 && r.statusCode <= 102).length;
}

const smsSchema = z.object({
  message: z.string().trim().min(5, 'Write a message first.').max(400),
  testPhone: z.string().trim().optional(),
});

export function registerMarketingRoutes(app: Express, rateLimit: RequestHandler) {
  app.get('/api/admin/marketing', (_req, res) => {
    const { missing, sandbox } = config();
    res.json({ missing, sandbox, recipients: audience().length, optOut: OPT_OUT });
  });

  app.post('/api/admin/marketing/sms', rateLimit, async (req: Request, res) => {
    const actor = req.session!;
    if (!SENDER_ROLES.includes(actor.role as StaffRole)) {
      res.status(403).json({ error: 'Only owners and managers can send campaigns.' });
      return;
    }
    const parsed = smsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }
    const { missing } = config();
    if (missing.length) {
      res.status(503).json({ error: `SMS is not set up. Missing: ${missing.join(', ')}.` });
      return;
    }
    const { message, testPhone } = parsed.data;
    let to = audience();
    if (testPhone) {
      const phone = normalizeKenyanPhone(testPhone);
      if (!phone) {
        res.status(400).json({ error: 'Enter a valid Kenyan phone number.' });
        return;
      }
      to = [phone];
    }
    if (!to.length) {
      res.status(400).json({ error: 'No customers have opted in to SMS offers yet.' });
      return;
    }

    let sent = 0;
    let failure = '';
    try {
      for (let i = 0; i < to.length; i += BATCH) {
        sent += await sendBatch(to.slice(i, i + BATCH), message + OPT_OUT);
      }
    } catch (err) {
      failure = err instanceof Error ? err.message : 'SMS provider could not be reached.';
    }
    addAuditLog(actor.fullName, actor.role as StaffRole, testPhone ? 'SMS_TEST' : 'SMS_CAMPAIGN', 'Marketing', `${sent}/${to.length} accepted: ${message.slice(0, 80)}`);
    persistStore();
    if (failure) {
      res.status(502).json({ error: `${failure} ${sent} of ${to.length} were accepted before it failed.` });
      return;
    }
    res.json({ sent, total: to.length });
  });
}
