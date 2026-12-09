export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const MAX_BUCKETS = 2000;
const buckets = new Map<string, number[]>();

function pruneRateLimiterBuckets(windowMs: number, now: number): void {
  const windowStart = now - windowMs;
  for (const [entryKey, timestamps] of buckets.entries()) {
    const active = timestamps.filter((ts) => ts > windowStart);
    if (active.length === 0) {
      buckets.delete(entryKey);
    } else if (active.length !== timestamps.length) {
      buckets.set(entryKey, active);
    }
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  const windowStart = now - windowMs;
  const existing = buckets.get(key);
  const timestamps = (existing ?? []).filter((ts) => ts > windowStart);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    buckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  if (!existing && buckets.size >= MAX_BUCKETS) {
    pruneRateLimiterBuckets(windowMs, now);
  }

  timestamps.push(now);
  buckets.delete(key);
  buckets.set(key, timestamps);

  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: now + windowMs,
  };
}

export function resetRateLimiter(): void {
  buckets.clear();
}

/**
 * Extracts client IP securely behind Google Cloud Run's Google Front End,
 * which appends the true client IP as the rightmost entry in X-Forwarded-For.
 */
export function getClientIdentifier(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost) return rightmost;
  }
  return headers.get('x-real-ip')?.trim() || 'unknown';
}
