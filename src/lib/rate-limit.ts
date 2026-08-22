/**
 * Minimal in-memory, fixed-window rate limiter.
 *
 * Scope and honest limitation: this process-local `Map` is correct for a
 * single Node server (local dev, a single long-running container) but does
 * NOT share state across multiple serverless function instances. A
 * multi-instance production deployment on Vercel should replace this with a
 * shared store (e.g. Upstash Redis / @upstash/ratelimit) behind the same
 * `checkRateLimit` interface — nothing above this module needs to change to
 * swap the backend. Shipping the in-memory version is still strictly better
 * than no limiting at all: it fully protects a single-instance deployment
 * and meaningfully raises the cost of abuse even on multi-instance ones.
 */

interface Bucket {
  count: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();

// Periodically forget old buckets so this Map can't grow unbounded.
const MAX_BUCKETS = 50_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now - existing.windowStart >= windowMs) {
    if (buckets.size >= MAX_BUCKETS) buckets.clear();
    buckets.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, retryAfterMs: windowMs - (now - existing.windowStart) };
  }

  existing.count++;
  return { allowed: true, remaining: limit - existing.count, retryAfterMs: 0 };
}

export class RateLimitExceededError extends Error {
  constructor(public retryAfterMs: number) {
    super(`Rate limit exceeded. Try again in ${Math.ceil(retryAfterMs / 1000)}s.`);
    this.name = "RateLimitExceededError";
  }
}

/** Throws RateLimitExceededError if this key has exceeded `limit` requests per `windowMs`. */
export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  const result = checkRateLimit(key, limit, windowMs);
  if (!result.allowed) throw new RateLimitExceededError(result.retryAfterMs);
}

/** Test-only: clears all rate-limit state between test cases. */
export function _resetRateLimitsForTests(): void {
  buckets.clear();
}
