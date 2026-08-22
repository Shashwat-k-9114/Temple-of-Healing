import { describe, expect, it, beforeEach } from "vitest";
import { checkRateLimit, enforceRateLimit, RateLimitExceededError, _resetRateLimitsForTests } from "../rate-limit";

describe("rate limiter", () => {
  beforeEach(() => {
    _resetRateLimitsForTests();
  });

  it("allows requests up to the limit within a window", () => {
    const key = "test:user1";
    for (let i = 0; i < 5; i++) {
      const result = checkRateLimit(key, 5, 60_000);
      expect(result.allowed).toBe(true);
    }
  });

  it("blocks the request once the limit is exceeded", () => {
    const key = "test:user2";
    for (let i = 0; i < 3; i++) checkRateLimit(key, 3, 60_000);
    const result = checkRateLimit(key, 3, 60_000);
    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it("tracks separate keys independently", () => {
    const a = "test:userA";
    const b = "test:userB";
    for (let i = 0; i < 3; i++) checkRateLimit(a, 3, 60_000);
    expect(checkRateLimit(a, 3, 60_000).allowed).toBe(false);
    expect(checkRateLimit(b, 3, 60_000).allowed).toBe(true);
  });

  it("resets after the window elapses", async () => {
    const key = "test:shortwindow";
    checkRateLimit(key, 1, 20);
    expect(checkRateLimit(key, 1, 20).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(checkRateLimit(key, 1, 20).allowed).toBe(true);
  });

  it("enforceRateLimit throws RateLimitExceededError once exceeded", () => {
    const key = "test:enforce";
    enforceRateLimit(key, 2, 60_000);
    enforceRateLimit(key, 2, 60_000);
    expect(() => enforceRateLimit(key, 2, 60_000)).toThrow(RateLimitExceededError);
  });
});
