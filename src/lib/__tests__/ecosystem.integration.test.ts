import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));

import { prisma } from "@/lib/prisma";
import { createPayment, markPaymentPaid, refundPayment, PaymentError } from "@/lib/commerce/payments";
import { availableSlots, createBookingHold, BookingError } from "@/lib/booking/bookings";
import { registerForEvent } from "@/lib/actions/events";
import { decideExpert, adminRefund } from "@/lib/actions/admin-ops";
import { executeTool } from "@/lib/ai/tools";
import { handleGuideMessage, guideStatus } from "@/lib/ai/pipeline";

/**
 * Integration tests against the real local/CI Postgres database. Every record
 * is created with a unique tag and removed afterwards.
 */
const tag = randomUUID().slice(0, 8);
const as = (id: string) => ({ user: { id, role: "USER", email: `${id}@example.com`, name: id, isDemoUser: false } });
const users: string[] = [];

async function makeUser(label: string) {
  const u = await prisma.user.create({ data: { email: `it-${label}-${tag}-${randomUUID().slice(0, 4)}@example.com`, name: label } });
  users.push(u.id);
  return u;
}

async function ledgerSum(paymentIds: string[]) {
  const agg = await prisma.ledgerEntry.aggregate({ where: { paymentId: { in: paymentIds } }, _sum: { amountPaise: true } });
  return agg._sum.amountPaise ?? 0;
}

let expertProfileId = "";
let serviceId = "";
let eventId = "";

beforeAll(async () => {
  const expertUser = await makeUser("expert");
  const expert = await prisma.expertProfile.create({
    data: {
      userId: expertUser.id,
      slug: `it-expert-${tag}`,
      displayName: "Integration Test Expert",
      headline: "Test fixture",
      kind: "WELLBEING",
      profession: "Yoga teacher",
      bio: "Test fixture — not a real practitioner.",
      status: "VERIFIED",
      isDemo: true,
    },
  });
  expertProfileId = expert.id;
  const svc = await prisma.expertService.create({
    data: { expertId: expert.id, title: "Test session", description: "Test", durationMin: 50, pricePaise: 120_000, format: "VIDEO" },
  });
  serviceId = svc.id;
  await prisma.availabilityRule.createMany({
    data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ expertId: expert.id, weekday, startMin: 0, endMin: 24 * 60 })),
  });
  const ev = await prisma.event.create({
    data: {
      slug: `it-event-${tag}`,
      title: "Test circle",
      summary: "Test",
      description: "Test",
      kind: "group_meditation",
      format: "ONLINE",
      startsAt: new Date(Date.now() + 7 * 86_400_000),
      endsAt: new Date(Date.now() + 7 * 86_400_000 + 3_600_000),
      capacity: 1,
      pricePaise: 0,
      status: "PUBLISHED",
    },
  });
  eventId = ev.id;
});

afterAll(async () => {
  const payments = await prisma.payment.findMany({ where: { userId: { in: users } }, select: { id: true } });
  const ids = payments.map((p) => p.id);
  await prisma.ledgerEntry.deleteMany({ where: { paymentId: { in: ids } } });
  await prisma.refund.deleteMany({ where: { paymentId: { in: ids } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: users } } });
  await prisma.payment.deleteMany({ where: { id: { in: ids } } });
  await prisma.eventRegistration.deleteMany({ where: { eventId } });
  await prisma.event.deleteMany({ where: { id: eventId } });
  await prisma.booking.deleteMany({ where: { expertId: expertProfileId } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("payments: idempotency, exactly-once fulfilment and a balanced ledger", () => {
  it("creating a payment twice with the same key returns the same payment", async () => {
    const u = await makeUser("payer");
    const key = `it:${tag}:sub`;
    const a = await createPayment({ userId: u.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: key });
    const b = await createPayment({ userId: u.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: key });
    expect(b.id).toBe(a.id);
    expect(await prisma.payment.count({ where: { idempotencyKey: key } })).toBe(1);

    // A webhook racing the redirect: five concurrent confirmations.
    const results = await Promise.all(Array.from({ length: 5 }, () => markPaymentPaid(a.id, null)));
    expect(results.filter((r) => !r.alreadyPaid)).toHaveLength(1);
    expect(await prisma.subscription.count({ where: { userId: u.id, status: "ACTIVE" } })).toBe(1);
    expect(await prisma.ledgerEntry.count({ where: { paymentId: a.id } })).toBe(3);
    expect(await ledgerSum([a.id])).toBe(0);
    const paid = await prisma.payment.findUniqueOrThrow({ where: { id: a.id } });
    expect(paid.invoiceNumber).toMatch(/^TOH-\d{4}-\d{6}$/);

    // Another user can't reuse the key.
    const other = await makeUser("intruder");
    await expect(createPayment({ userId: other.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: key })).rejects.toBeInstanceOf(PaymentError);
  });

  it("partial then full refunds reverse the ledger proportionally and are idempotent", async () => {
    const u = await makeUser("refund");
    const p = await createPayment({ userId: u.id, purpose: "SUBSCRIPTION", refId: "temple_plus_month", listPricePaise: 29_900, idempotencyKey: `it:${tag}:refund` });
    await markPaymentPaid(p.id, null);
    const r1 = await refundPayment({ paymentId: p.id, amountPaise: 10_000, reason: "test", idempotencyKey: `it:${tag}:r1`, approvedBy: null });
    const again = await refundPayment({ paymentId: p.id, amountPaise: 10_000, reason: "test", idempotencyKey: `it:${tag}:r1`, approvedBy: null });
    expect(again.id).toBe(r1.id);
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("PARTIALLY_REFUNDED");
    await expect(refundPayment({ paymentId: p.id, amountPaise: 50_000, reason: "too much", idempotencyKey: `it:${tag}:r2`, approvedBy: null })).rejects.toBeInstanceOf(PaymentError);
    await refundPayment({ paymentId: p.id, reason: "rest", idempotencyKey: `it:${tag}:r3`, approvedBy: null });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("REFUNDED");
    expect(await ledgerSum([p.id])).toBe(0);
    const cash = await prisma.ledgerEntry.aggregate({ where: { paymentId: p.id, account: "customer_cash" }, _sum: { amountPaise: true } });
    expect(cash._sum.amountPaise).toBe(0);
  });
});

describe("booking: concurrency is enforced by the database", () => {
  it("of five clients racing for one slot, exactly one gets the hold", async () => {
    const slots = await availableSlots(serviceId, 14);
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0];
    const clients = await Promise.all([1, 2, 3, 4, 5].map((i) => makeUser(`client${i}`)));
    const outcomes = await Promise.allSettled(clients.map((c) => createBookingHold({ clientId: c.id, serviceId, startsAt: slot })));
    const ok = outcomes.filter((o) => o.status === "fulfilled");
    const failed = outcomes.filter((o): o is PromiseRejectedResult => o.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(4);
    for (const f of failed) expect(f.reason).toBeInstanceOf(BookingError);
    expect(await prisma.booking.count({ where: { expertId: expertProfileId, startsAt: slot, status: "PENDING_PAYMENT" } })).toBe(1);
    // The slot is no longer offered.
    expect((await availableSlots(serviceId, 14)).some((s) => s.getTime() === slot.getTime())).toBe(false);
  });

  it("the expert cannot book their own service", async () => {
    const expert = await prisma.expertProfile.findUniqueOrThrow({ where: { id: expertProfileId } });
    const [slot] = await availableSlots(serviceId, 14);
    await expect(createBookingHold({ clientId: expert.userId, serviceId, startsAt: slot })).rejects.toThrow(/own service/);
  });

  it("a paid booking confirms with a balanced marketplace ledger", async () => {
    const client = await makeUser("payclient");
    const [slot] = await availableSlots(serviceId, 14);
    const hold = await createBookingHold({ clientId: client.id, serviceId, startsAt: slot });
    const p = await createPayment({ userId: client.id, purpose: "BOOKING", refId: hold.id, listPricePaise: 120_000, payeeExpertId: expertProfileId, commissionScope: "SERVICE_WELLBEING", idempotencyKey: `it:${tag}:booking` });
    await markPaymentPaid(p.id, null);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: hold.id } })).status).toBe("CONFIRMED");
    expect(await ledgerSum([p.id])).toBe(0);
    const owed = await prisma.ledgerEntry.aggregate({ where: { paymentId: p.id, account: `expert_payable:${expertProfileId}` }, _sum: { amountPaise: true } });
    expect(owed._sum.amountPaise).toBe(-102_000);
  });
});

describe("events: capacity can't be oversold", () => {
  it("with one seat and three concurrent registrations, one confirms and two are waitlisted", async () => {
    const people = await Promise.all([1, 2, 3].map((i) => makeUser(`attendee${i}`)));
    for (const p of people) mockAuth.mockResolvedValueOnce(as(p.id));
    const results = await Promise.all(people.map(() => registerForEvent(eventId)));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual(["CONFIRMED", "WAITLISTED", "WAITLISTED"]);
  });
});

describe("staff segregation enforced in server actions", () => {
  it("a verifier cannot verify their own professional profile", async () => {
    const expert = await prisma.expertProfile.findUniqueOrThrow({ where: { id: expertProfileId } });
    await prisma.staffRoleAssignment.create({ data: { userId: expert.userId, role: "VERIFIER" } });
    mockAuth.mockResolvedValueOnce(as(expert.userId));
    const fd = new FormData();
    fd.set("id", expertProfileId);
    fd.set("decision", "verify");
    await expect(decideExpert(fd)).rejects.toThrow(/own profile/);
    await prisma.staffRoleAssignment.deleteMany({ where: { userId: expert.userId } });
  });

  it("an editor cannot issue refunds", async () => {
    const editor = await makeUser("editor");
    await prisma.staffRoleAssignment.create({ data: { userId: editor.id, role: "EDITOR" } });
    mockAuth.mockResolvedValueOnce(as(editor.id));
    const fd = new FormData();
    fd.set("paymentId", "anything");
    fd.set("reason", "not allowed");
    await expect(adminRefund(fd)).rejects.toThrow(/permission/);
  });
});

describe("Temple Guide: journal consent and safety without a provider", () => {
  it("the journal tool returns nothing without consent, and only shared entries of the same user with it", async () => {
    const owner = await makeUser("journaler");
    const other = await makeUser("stranger");
    await prisma.journalEntry.createMany({
      data: [
        { userId: owner.id, entryDate: new Date(), body: `shared-${tag}`, aiAccessible: true },
        { userId: owner.id, entryDate: new Date(), body: `private-${tag}`, aiAccessible: false },
        { userId: other.id, entryDate: new Date(), body: `others-${tag}`, aiAccessible: true },
      ],
    });
    const denied = await executeTool("read_shared_journal", {}, owner.id, false);
    expect(denied.summary).not.toContain(tag);
    const allowed = await executeTool("read_shared_journal", { limit: 5 }, owner.id, true);
    expect(allowed.summary).toContain(`shared-${tag}`);
    expect(allowed.summary).not.toContain(`private-${tag}`);
    expect(allowed.summary).not.toContain(`others-${tag}`);
  });

  it("answers a crisis message with verified resources even when no AI provider is configured", async () => {
    const u = await makeUser("guide");
    const conv = await prisma.aiConversation.create({ data: { userId: u.id } });
    const reply = await handleGuideMessage({ viewerId: u.id, conversationId: conv.id, text: "I want to end my life", language: "en" });
    expect(reply.safety.level).toBe("crisis");
    expect(reply.content).toContain("14416");
    expect(reply.resources?.length).toBeGreaterThan(0);
  });

  it("reports itself unavailable rather than faking an answer when credentials are missing", async () => {
    const status = await guideStatus();
    if (process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY) return; // only meaningful without keys
    expect(status.available).toBe(false);
    const u = await makeUser("guide2");
    const conv = await prisma.aiConversation.create({ data: { userId: u.id } });
    const reply = await handleGuideMessage({ viewerId: u.id, conversationId: conv.id, text: "What is pranayama?", language: "en" });
    expect(reply.unavailable).toBeTruthy();
    expect(reply.content).toMatch(/isn't switched on/);
  });

  it("refuses another user's conversation", async () => {
    const a = await makeUser("conv-a");
    const b = await makeUser("conv-b");
    const conv = await prisma.aiConversation.create({ data: { userId: a.id } });
    await expect(handleGuideMessage({ viewerId: b.id, conversationId: conv.id, text: "hello", language: "en" })).rejects.toThrow(/not found/);
  });
});
