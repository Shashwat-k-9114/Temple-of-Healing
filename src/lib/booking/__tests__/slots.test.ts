import { describe, expect, it } from "vitest";
import { generateSlots, tzOffsetMinutes, zonedToUtc } from "@/lib/booking/slots";
import { roomOpen } from "@/lib/booking/bookings";

describe("booking: timezone-aware slot generation", () => {
  it("knows India is UTC+5:30 and New York changes with DST", () => {
    expect(tzOffsetMinutes(new Date("2026-12-14T00:00:00Z"), "Asia/Kolkata")).toBe(330);
    expect(tzOffsetMinutes(new Date("2026-07-01T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(tzOffsetMinutes(new Date("2026-12-01T12:00:00Z"), "America/New_York")).toBe(-300);
  });

  it("converts local wall-clock time to the right UTC instant", () => {
    expect(zonedToUtc(2026, 11, 14, 10 * 60, "Asia/Kolkata").toISOString()).toBe("2026-12-14T04:30:00.000Z");
  });

  const base = {
    rules: [{ weekday: 1, startMin: 9 * 60, endMin: 12 * 60 }], // Mondays 09:00–12:00 local
    durationMin: 50,
    bufferMin: 10,
    timeZone: "Asia/Kolkata",
    from: new Date("2026-12-13T18:30:00Z"), // Mon 14 Dec 00:00 IST
    days: 1,
    minLeadMinutes: 0,
  };

  it("steps by duration + buffer inside the availability window", () => {
    const slots = generateSlots({ ...base, busy: [] }).map((d) => d.toISOString());
    expect(slots).toEqual(["2026-12-14T03:30:00.000Z", "2026-12-14T04:30:00.000Z", "2026-12-14T05:30:00.000Z"]);
  });

  it("removes slots that collide with an existing booking (including the buffer)", () => {
    const busy = [{ startsAt: new Date("2026-12-14T04:30:00Z"), endsAt: new Date("2026-12-14T05:20:00Z") }];
    const slots = generateSlots({ ...base, busy }).map((d) => d.toISOString());
    // 04:30 is taken; 03:30 + 10 min buffer ends exactly at 04:30, which is allowed (half-open intervals).
    expect(slots).toEqual(["2026-12-14T03:30:00.000Z", "2026-12-14T05:30:00.000Z"]);
    const tighter = [{ startsAt: new Date("2026-12-14T04:25:00Z"), endsAt: new Date("2026-12-14T05:20:00Z") }];
    expect(generateSlots({ ...base, busy: tighter }).map((d) => d.toISOString())).toEqual(["2026-12-14T05:30:00.000Z"]);
  });

  it("respects the minimum lead time", () => {
    const slots = generateSlots({ ...base, busy: [], minLeadMinutes: 10 * 60 + 30 }); // earliest 10:30 IST
    expect(slots.map((d) => d.toISOString())).toEqual(["2026-12-14T05:30:00.000Z"]);
  });

  it("opens the consultation room only around the booked time and only once confirmed", () => {
    const b = { startsAt: new Date("2026-12-14T04:30:00Z"), endsAt: new Date("2026-12-14T05:20:00Z"), status: "CONFIRMED" };
    expect(roomOpen(b, new Date("2026-12-14T04:25:00Z"))).toBe(true);
    expect(roomOpen(b, new Date("2026-12-14T03:00:00Z"))).toBe(false);
    expect(roomOpen(b, new Date("2026-12-14T07:00:00Z"))).toBe(false);
    expect(roomOpen({ ...b, status: "PENDING_PAYMENT" }, new Date("2026-12-14T04:40:00Z"))).toBe(false);
  });
});
