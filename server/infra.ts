import process from 'node:process';
import pg from 'pg';
import { Redis } from 'ioredis';

/** Postgres and Redis are used when their URLs are set; without them the app runs on file and memory. */
export const pool = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 })
  : null;
pool?.on('error', (err) => console.error('Postgres connection error:', err.message));

// family: 0 lets ioredis resolve IPv6 private network names.
export const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, { family: 0, maxRetriesPerRequest: 1 })
  : null;
let redisErrorLogged = false;
redis?.on('error', (err) => {
  if (!redisErrorLogged) console.error('Redis connection error:', err.message);
  redisErrorLogged = true;
});
redis?.on('ready', () => {
  redisErrorLogged = false;
});

const buckets = new Map<string, { count: number; resetAt: number }>();

function hitInMemory(key: string, windowMs: number) {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
  }
  bucket.count += 1;
  return { count: bucket.count, ttlMs: bucket.resetAt - now };
}

/** Counts a request in a fixed window. Falls back to memory, so limits never switch off. */
export async function countHit(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
  if (redis?.status === 'ready') {
    try {
      const results = await redis
        .multi()
        .set(`rl:${key}`, 0, 'PX', windowMs, 'NX')
        .incr(`rl:${key}`)
        .pttl(`rl:${key}`)
        .exec();
      if (results) return { count: Number(results[1][1]), ttlMs: Math.max(1, Number(results[2][1])) };
    } catch {
      // fall through to memory
    }
  }
  return hitInMemory(key, windowMs);
}

export interface BlockedRequest {
  at: string;
  ip: string;
  area: string;
}
const blocked: BlockedRequest[] = [];

export function recordBlocked(entry: BlockedRequest): void {
  blocked.unshift(entry);
  blocked.length = Math.min(blocked.length, 50);
  if (redis?.status === 'ready') {
    redis.multi().lpush('security:blocked', JSON.stringify(entry)).ltrim('security:blocked', 0, 49).exec().catch(() => {});
  }
}

export async function recentBlocked(): Promise<BlockedRequest[]> {
  if (redis?.status === 'ready') {
    try {
      return (await redis.lrange('security:blocked', 0, 49)).map((s) => JSON.parse(s) as BlockedRequest);
    } catch {
      // fall through to memory
    }
  }
  return blocked;
}
