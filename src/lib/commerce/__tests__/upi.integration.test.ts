import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));

import { prisma } from "@/lib/prisma";
import { createPayment, refundPayment } from "@/lib/commerce/payments";
import { createBookingHold, availableSlots } from "@/lib/booking/bookings";
import { submitUpiReference, confirmUpiPayment, rejectUpiPayment, markUpiRefundSent } from "@/lib/actions/upi";

/**
 * Direct UPI against the real local database. Money can't actually move in a
 * test, so "the bank statement shows it" is played by a finance user pressing
 * confirm — exactly the human step the feature relies on.
 */
const tag = randomUUID().slice(0, 8);
const users: string[] = [];
const flagsBefore = new Map<string, boolean | null>();
let expertId = "";
let serviceId = "";
let utrSeq = 0;
const nextUtr = () => `9${tag.replace(/\D/g, "").padEnd(6, "7").slice(0, 6)}${String(++utrSeq).padStart(5, "0")}`;

const as = (id: string) => ({ user: { id, role: "USER", email: `${id}@example.com`, name: id, isDemoUser: false } });
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

async function makeUser(label: string, role?: "FINANCE" | "SUPPORT") {
  const u = await prisma.user.create({ data: { email: `upi-${label}-${tag}@example.com`, name: label } });
  users.push(u.id);
  if (role) await prisma.staffRoleAssignment.create({ data: { userId: u.id, role } });
  return u;
}

async function setFlag(key: string, enabled: boolean) {
  if (!flagsBefore.has(key)) flagsBefore.set(key, (await prisma.featureFlag.findUnique({ where: { key } }))?.enabled ?? null);
  await prisma.featureFlag.upsert({ where: { key }, update: { enabled }, create: { key, enabled, description: "test" } });
}

beforeAll(async () => {
  process.env.UPI_PAYEE_VPA = "templeofhealing@okaxis";
  process.env.UPI_PAYEE_NAME = "Temple of Healing";
  await setFlag("payments_live", false);
  await setFlag("payments_upi_direct", true);
  await setFlag("upi_direct_marketplace", false);

  const eu = await makeUser("expert");
  const expert = await prisma.expertProfile.create({
    data: { userId: eu.id, slug: `upi-expert-${tag}`, displayName: "UPI Test Expert", headline: "Fixture", kind: "WELLBEING", profession: "Teacher", bio: "Fixture.", status: "VERIFIED", isDemo: true },
  });
  expertId = expert.id;
  serviceId = (await prisma.expertService.create({ data: { expertId, title: "Session", description: "x", durationMin: 50, pricePaise: 120_000, format: "VIDEO" } })).id;
  await prisma.availabilityRule.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ expertId, weekday, startMin: 0, endMin: 1440 })) });
});

afterAll(async () => {
  delete process.env.UPI_PAYEE_VPA;
  delete process.env.UPI_PAYEE_NAME;
  for (const [key, v] of flagsBefore) {
    if (v === null) await prisma.featureFlag.deleteMany({ where: { key } });
    else await prisma.featureFlag.update({ where: { key }, data: { enabled: v } });
  }
  const ids = (await prisma.payment.findMany({ where: { userId: { in: users } }, select: { id: true } })).map((p) => p.id);
  await prisma.ledgerEntry.deleteMany({ where: { paymentId: { in: ids } } });
  await prisma.refund.deleteMany({ where: { paymentId: { in: ids } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: users } } });
  await prisma.payment.deleteMany({ where: { id: { in: ids } } });
  await prisma.booking.deleteMany({ where: { expertId } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("direct UPI: provider selection", () => {
  it("is used for platform sales once configured and switched on", async () => {
    const u = await makeUser("buyer-a");
    const p = await createPayment({ userId: u.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `upi:${tag}:a` });
    expect(p.provider).toBe("upi");
    expect(p.status).toBe("CREATED");
  });

  it("is not used for sales on behalf of experts unless that is separately approved", async () => {
    const u = await makeUser("client-a");
    const [slot] = await availableSlots(serviceId, 14);
    const hold = await createBookingHold({ clientId: u.id, serviceId, startsAt: slot });
    const p = await createPayment({ userId: u.id, purpose: "BOOKING", refId: hold.id, listPricePaise: 120_000, payeeExpertId: expertId, commissionScope: "SERVICE_WELLBEING", idempotencyKey: `upi:${tag}:mk` });
    expect(p.provider).toBe("test");
  });
});

describe("direct UPI: payer reference → finance verification → fulfilment", () => {
  it("rejects malformed references, accepts a real one once, and refuses reuse of the same UTR", async () => {
    const u = await makeUser("buyer-b");
    const p = await createPayment({ userId: u.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `upi:${tag}:b` });

    mockAuth.mockResolvedValueOnce(as(u.id));
    expect(await submitUpiReference(p.id, null, fd({ utr: "12345" }))).toMatchObject({ ok: false });

    const utr = nextUtr();
    mockAuth.mockResolvedValueOnce(as(u.id));
    expect(await submitUpiReference(p.id, null, fd({ utr: `${utr.slice(0, 4)} ${utr.slice(4, 8)} ${utr.slice(8)}` }))).toMatchObject({ ok: true });
    const after = await prisma.payment.findUniqueOrThrow({ where: { id: p.id } });
    expect(after.status).toBe("AWAITING_VERIFICATION");
    expect(after.upiUtr).toBe(utr);
    expect(await prisma.subscription.count({ where: { userId: u.id } })).toBe(0); // nothing fulfilled yet

    const other = await makeUser("buyer-c");
    const p2 = await createPayment({ userId: other.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `upi:${tag}:c` });
    mockAuth.mockResolvedValueOnce(as(other.id));
    const dup = await submitUpiReference(p2.id, null, fd({ utr }));
    expect(dup).toMatchObject({ ok: false });
    expect(dup?.error).toMatch(/already been used/);

    // Someone else can't submit a reference for this payment.
    mockAuth.mockResolvedValueOnce(as(other.id));
    expect(await submitUpiReference(p.id, null, fd({ utr: nextUtr() }))).toMatchObject({ ok: false, error: "Payment not found." });
  });

  it("only finance can confirm, never for their own payment, and confirmation fulfils with a balanced ledger", async () => {
    const buyer = await makeUser("buyer-d", "FINANCE"); // a finance staff member buying for themself
    const p = await createPayment({ userId: buyer.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `upi:${tag}:d` });
    mockAuth.mockResolvedValueOnce(as(buyer.id));
    await submitUpiReference(p.id, null, fd({ utr: nextUtr() }));

    mockAuth.mockResolvedValueOnce(as(buyer.id));
    await expect(confirmUpiPayment(fd({ paymentId: p.id }))).rejects.toThrow(/your own payment/);

    const support = await makeUser("support", "SUPPORT");
    mockAuth.mockResolvedValueOnce(as(support.id));
    await expect(confirmUpiPayment(fd({ paymentId: p.id }))).rejects.toThrow(/permission/);

    const finance = await makeUser("finance", "FINANCE");
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await confirmUpiPayment(fd({ paymentId: p.id, note: "HDFC stmt line 14" }));

    const paid = await prisma.payment.findUniqueOrThrow({ where: { id: p.id } });
    expect(paid.status).toBe("PAID");
    expect(paid.verifiedById).toBe(finance.id);
    expect(paid.invoiceNumber).toMatch(/^TOH-/);
    expect(await prisma.subscription.count({ where: { userId: buyer.id, status: "ACTIVE" } })).toBe(1);
    const sum = await prisma.ledgerEntry.aggregate({ where: { paymentId: p.id }, _sum: { amountPaise: true } });
    expect(sum._sum.amountPaise).toBe(0);

    // Confirming twice is refused rather than double-fulfilling.
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await expect(confirmUpiPayment(fd({ paymentId: p.id }))).rejects.toThrow(/isn't waiting/);
  });

  it("keeps a booking reserved while checking, and rejection releases it", async () => {
    await setFlag("upi_direct_marketplace", true);
    const client = await makeUser("client-b");
    const [slot] = await availableSlots(serviceId, 14);
    const hold = await createBookingHold({ clientId: client.id, serviceId, startsAt: slot });
    const p = await createPayment({ userId: client.id, purpose: "BOOKING", refId: hold.id, listPricePaise: 120_000, payeeExpertId: expertId, commissionScope: "SERVICE_WELLBEING", idempotencyKey: `upi:${tag}:bk` });
    expect(p.provider).toBe("upi");

    mockAuth.mockResolvedValueOnce(as(client.id));
    await submitUpiReference(p.id, null, fd({ utr: nextUtr() }));
    const held = await prisma.booking.findUniqueOrThrow({ where: { id: hold.id } });
    expect(held.holdExpiresAt!.getTime() - Date.now()).toBeGreaterThan(23 * 3_600_000);

    const finance = await makeUser("finance-2", "FINANCE");
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await expect(rejectUpiPayment(fd({ paymentId: p.id, reason: "no" }))).rejects.toThrow(/reason/);
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await rejectUpiPayment(fd({ paymentId: p.id, reason: "No credit with this UTR on 11 Dec statement." }));

    expect((await prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("FAILED");
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: hold.id } })).status).toBe("EXPIRED");
    expect((await availableSlots(serviceId, 14)).some((s) => s.getTime() === slot.getTime())).toBe(true);
    expect(await prisma.notification.count({ where: { userId: client.id, title: "We couldn't confirm your UPI payment" } })).toBe(1);
    await setFlag("upi_direct_marketplace", false);
  });

  it("records UPI refunds as pending until finance sends the money and logs its UTR", async () => {
    const buyer = await makeUser("buyer-e");
    const p = await createPayment({ userId: buyer.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `upi:${tag}:e` });
    mockAuth.mockResolvedValueOnce(as(buyer.id));
    await submitUpiReference(p.id, null, fd({ utr: nextUtr() }));
    const finance = await makeUser("finance-3", "FINANCE");
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await confirmUpiPayment(fd({ paymentId: p.id }));

    const refund = await refundPayment({ paymentId: p.id, reason: "Changed mind", idempotencyKey: `upi:${tag}:refund`, approvedBy: finance.id });
    expect(refund.status).toBe("pending");
    const sum = await prisma.ledgerEntry.aggregate({ where: { paymentId: p.id }, _sum: { amountPaise: true } });
    expect(sum._sum.amountPaise).toBe(0);

    mockAuth.mockResolvedValueOnce(as(finance.id));
    await expect(markUpiRefundSent(fd({ refundId: refund.id, reference: "abc" }))).rejects.toThrow(/12-digit/);
    mockAuth.mockResolvedValueOnce(as(finance.id));
    await markUpiRefundSent(fd({ refundId: refund.id, reference: nextUtr() }));
    const done = await prisma.refund.findUniqueOrThrow({ where: { id: refund.id } });
    expect(done.status).toBe("processed");
    expect(done.manualSettledBy).toBe(finance.id);
  });
});
