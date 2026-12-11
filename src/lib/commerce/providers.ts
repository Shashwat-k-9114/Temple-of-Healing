import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Payment provider abstraction.
 *
 * - `test`: the default. No money moves. A payment is only marked paid when
 *   the payer explicitly confirms on the clearly-labelled test checkout page.
 *   It exists so the complete booking / subscription / course / event flows
 *   can be exercised end-to-end without live credentials.
 * - `razorpay`: real Orders API + signature verification. Only selected when
 *   RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set AND the `payments_live`
 *   feature flag is switched on by a super-administrator. Nothing in this
 *   codebase turns that flag on automatically.
 * - `upi`: zero-fee direct UPI to the platform's own UPI ID (see upi.ts).
 *   Real money, verified by a finance team member against the bank
 *   statement. Selected only when UPI_PAYEE_VPA/NAME are set AND the
 *   `payments_upi_direct` flag is on.
 */
export interface CreateOrderInput {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface CreatedOrder {
  providerOrderId: string;
  checkout: { kind: "test" } | { kind: "upi" } | { kind: "razorpay"; keyId: string; orderId: string; amount: number; currency: string };
}

export interface PaymentProvider {
  readonly name: "test" | "razorpay" | "upi";
  createOrder(input: CreateOrderInput): Promise<CreatedOrder>;
  verifyCheckoutSignature(params: { orderId: string; paymentId: string; signature: string }): boolean;
  refund(params: { providerPaymentId: string; amountPaise: number }): Promise<{ ok: boolean; reference?: string }>;
}

export class TestPaymentProvider implements PaymentProvider {
  readonly name = "test" as const;
  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    return { providerOrderId: `test_order_${input.receipt}`, checkout: { kind: "test" } };
  }
  verifyCheckoutSignature(): boolean {
    // Test payments are confirmed through an authenticated server action, never a client signature.
    return false;
  }
  async refund(): Promise<{ ok: boolean; reference?: string }> {
    return { ok: true, reference: `test_refund_${Date.now()}` };
  }
}

export class UpiDirectProvider implements PaymentProvider {
  readonly name = "upi" as const;
  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    return { providerOrderId: `upi_order_${input.receipt}`, checkout: { kind: "upi" } };
  }
  verifyCheckoutSignature(): boolean {
    // There is no signature: direct UPI payments are confirmed only by a person checking the bank statement.
    return false;
  }
  async refund(): Promise<{ ok: boolean; reference?: string }> {
    // No API can push money back: the refund is recorded and staff send it manually.
    return { ok: true, reference: "manual" };
  }
}

export function razorpaySignature(orderId: string, paymentId: string, secret: string): string {
  return createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

export function verifyRazorpayWebhook(rawBody: string, signature: string, webhookSecret: string): boolean {
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
}

export class RazorpayProvider implements PaymentProvider {
  readonly name = "razorpay" as const;
  constructor(
    private keyId: string,
    private keySecret: string
  ) {}

  private authHeader() {
    return "Basic " + Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
  }

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: this.authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt, notes: input.notes }),
    });
    if (!res.ok) throw new Error(`Razorpay order creation failed (${res.status})`);
    const order = (await res.json()) as { id: string; amount: number; currency: string };
    return {
      providerOrderId: order.id,
      checkout: { kind: "razorpay", keyId: this.keyId, orderId: order.id, amount: order.amount, currency: order.currency },
    };
  }

  verifyCheckoutSignature({ orderId, paymentId, signature }: { orderId: string; paymentId: string; signature: string }): boolean {
    const expected = razorpaySignature(orderId, paymentId, this.keySecret);
    const a = Buffer.from(expected);
    const b = Buffer.from(signature ?? "");
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async refund({ providerPaymentId, amountPaise }: { providerPaymentId: string; amountPaise: number }) {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(providerPaymentId)}/refund`, {
      method: "POST",
      headers: { Authorization: this.authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amountPaise }),
    });
    if (!res.ok) return { ok: false };
    const body = (await res.json()) as { id: string };
    return { ok: true, reference: body.id };
  }
}

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function providerFor(liveEnabled: boolean): PaymentProvider {
  if (liveEnabled && razorpayConfigured()) {
    return new RazorpayProvider(process.env.RAZORPAY_KEY_ID!, process.env.RAZORPAY_KEY_SECRET!);
  }
  return new TestPaymentProvider();
}
