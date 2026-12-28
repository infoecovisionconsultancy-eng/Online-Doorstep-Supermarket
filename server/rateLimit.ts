import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { countHit, recordBlocked } from './infra';

// Rate limiter for auth and sensitive routes, shared through Redis when configured
export function createRateLimiter(bucketPrefix: string, maxRequests: number, windowMs: number) {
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
