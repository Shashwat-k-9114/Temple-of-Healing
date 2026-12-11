/**
 * Pure slot generation. Availability rules are expressed in the expert's
 * local wall-clock time; slots are returned as UTC instants.
 */
export interface Rule {
  weekday: number; // 0 = Sunday
  startMin: number;
  endMin: number;
}

export interface Busy {
  startsAt: Date;
  endsAt: Date;
}

/** Offset (minutes) of `timeZone` from UTC at the given instant. */
export function tzOffsetMinutes(instant: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(instant).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - instant.getTime()) / 60_000);
}

/** UTC instant for a local wall-clock date + minutes-from-midnight in `timeZone`. */
export function zonedToUtc(y: number, m: number, d: number, minutes: number, timeZone: string): Date {
  const guess = new Date(Date.UTC(y, m, d, 0, minutes));
  const offset = tzOffsetMinutes(guess, timeZone);
  const result = new Date(guess.getTime() - offset * 60_000);
  // Re-check once around DST boundaries.
  const offset2 = tzOffsetMinutes(result, timeZone);
  return offset2 === offset ? result : new Date(guess.getTime() - offset2 * 60_000);
}

/** Local calendar date parts of `instant` in `timeZone`. */
export function localDateParts(instant: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const parts = Object.fromEntries(dtf.formatToParts(instant).map((p) => [p.type, p.value]));
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { y: +parts.year, m: +parts.month - 1, d: +parts.day, weekday: weekdayIndex };
}

export function overlaps(a: Busy, b: Busy): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function generateSlots(params: {
  rules: Rule[];
  busy: Busy[];
  durationMin: number;
  bufferMin: number;
  timeZone: string;
  from: Date;
  days: number;
  minLeadMinutes: number;
}): Date[] {
  const { rules, busy, durationMin, bufferMin, timeZone, from, days, minLeadMinutes } = params;
  const earliest = new Date(from.getTime() + minLeadMinutes * 60_000);
  const out: Date[] = [];
  const step = durationMin + bufferMin;
  for (let i = 0; i < days; i++) {
    const dayInstant = new Date(from.getTime() + i * 86_400_000);
    const { y, m, d, weekday } = localDateParts(dayInstant, timeZone);
    for (const rule of rules.filter((r) => r.weekday === weekday)) {
      for (let start = rule.startMin; start + durationMin <= rule.endMin; start += step) {
        const startsAt = zonedToUtc(y, m, d, start, timeZone);
        if (startsAt < earliest) continue;
        const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
        const padded = { startsAt, endsAt: new Date(endsAt.getTime() + bufferMin * 60_000) };
        if (busy.some((b) => overlaps(padded, b))) continue;
        out.push(startsAt);
      }
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}
