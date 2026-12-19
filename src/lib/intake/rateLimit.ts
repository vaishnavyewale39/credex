/**
 * Simple in-memory per-IP sliding-window rate limiter.
 *
 * NOTE: Does NOT survive serverless cold starts or share state across multiple
 * instances. Documented in ARCHITECTURE.md — move to Redis/Upstash/Supabase
 * before production launch.
 */

const WINDOW_MS = 60_000;
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  ip: string,
  limitPerMinute: number,
  nowMs: number = Date.now(),
): { allowed: boolean; remaining: number } {
  if (limitPerMinute <= 0) {
    return { allowed: false, remaining: 0 };
  }

  const key = ip || "unknown";
  const cutoff = nowMs - WINDOW_MS;
  const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= limitPerMinute) {
    buckets.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(nowMs);
  buckets.set(key, timestamps);
  return { allowed: true, remaining: Math.max(0, limitPerMinute - timestamps.length) };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
