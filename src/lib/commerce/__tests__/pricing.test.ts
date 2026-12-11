import { describe, expect, it } from "vitest";
import { applyCoupon, marketplaceSplit, platformSaleSplit, proportionalRefund } from "@/lib/commerce/pricing";
import { razorpaySignature, verifyRazorpayWebhook } from "@/lib/commerce/providers";
import { createHmac } from "node:crypto";

const GST = { rateBps: 1800, inclusive: true, active: true };
const WELLBEING = { percentBps: 1500, fixedFeePaise: 0, enabled: true };

describe("pricing: marketplace split", () => {
  it("takes the configured commission, carves GST out of the platform fee, and pays the expert the rest", () => {
    const s = marketplaceSplit(120_000, WELLBEING, GST);
    expect(s.expertPayablePaise).toBe(102_000);
    expect(s.platformFeePaise + s.taxPaise).toBe(18_000);
    expect(s.taxPaise).toBe(2_746); // 18000 * 18/118, rounded
    expect(s.platformFeePaise + s.taxPaise + s.expertPayablePaise).toBe(s.amountPaise);
  });

  it("charges nothing when the commission rule is disabled (e.g. clinical services by default)", () => {
    const s = marketplaceSplit(150_000, { percentBps: 1500, fixedFeePaise: 0, enabled: false }, GST);
    expect(s).toEqual({ amountPaise: 150_000, platformFeePaise: 0, taxPaise: 0, expertPayablePaise: 150_000 });
  });

  it("supports a fixed software fee and never takes more than the price", () => {
    expect(marketplaceSplit(10_000, { percentBps: 0, fixedFeePaise: 5_000, enabled: true }, null).expertPayablePaise).toBe(5_000);
    expect(marketplaceSplit(1_000, { percentBps: 0, fixedFeePaise: 5_000, enabled: true }, null).expertPayablePaise).toBe(0);
  });

  it("always balances across many amounts", () => {
    for (let a = 0; a < 500_000; a += 997) {
      const s = marketplaceSplit(a, WELLBEING, GST);
      expect(s.platformFeePaise + s.taxPaise + s.expertPayablePaise).toBe(a);
      expect(Math.min(s.platformFeePaise, s.taxPaise, s.expertPayablePaise)).toBeGreaterThanOrEqual(0);
    }
  });

  it("rejects negative amounts", () => {
    expect(() => marketplaceSplit(-1, WELLBEING, GST)).toThrow();
  });
});

describe("pricing: platform sale, coupons and refunds", () => {
  it("treats a subscription as platform revenue with inclusive GST", () => {
    const s = platformSaleSplit(29_900, GST);
    expect(s.taxPaise).toBe(4_561);
    expect(s.platformFeePaise).toBe(25_339);
    expect(s.expertPayablePaise).toBe(0);
  });

  it("applies percentage and fixed coupons without going below zero", () => {
    expect(applyCoupon(29_900, { percentOff: 10 })).toBe(2_990);
    expect(applyCoupon(29_900, { amountOffPaise: 50_000 })).toBe(29_900);
    expect(applyCoupon(29_900, { percentOff: 250 })).toBe(29_900);
    expect(applyCoupon(29_900, null)).toBe(0);
  });

  it("splits partial refunds proportionally and the parts always sum to the refund", () => {
    const original = marketplaceSplit(120_000, WELLBEING, GST);
    for (const r of [1, 333, 60_000, 119_999, 120_000]) {
      const part = proportionalRefund(original, r);
      expect(part.platformFeePaise + part.taxPaise + part.expertPayablePaise).toBe(r);
    }
    expect(proportionalRefund(original, 120_000)).toEqual(original);
    expect(() => proportionalRefund(original, 120_001)).toThrow();
    expect(() => proportionalRefund(original, 0)).toThrow();
  });
});

describe("payments: Razorpay signature verification", () => {
  it("accepts a correct checkout signature and rejects a tampered one", () => {
    const sig = createHmac("sha256", "secret").update("order_1|pay_1").digest("hex");
    expect(razorpaySignature("order_1", "pay_1", "secret")).toBe(sig);
    expect(razorpaySignature("order_1", "pay_2", "secret")).not.toBe(sig);
  });

  it("verifies webhooks against the raw body only", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    const sig = createHmac("sha256", "whsec").update(body).digest("hex");
    expect(verifyRazorpayWebhook(body, sig, "whsec")).toBe(true);
    expect(verifyRazorpayWebhook(body + " ", sig, "whsec")).toBe(false);
    expect(verifyRazorpayWebhook(body, sig, "other")).toBe(false);
    expect(verifyRazorpayWebhook(body, "short", "whsec")).toBe(false);
  });
});
