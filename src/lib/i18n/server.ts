import { cookies } from "next/headers";
import { LANGS, translate, type DictKey, type Lang } from "@/lib/i18n/dict";

export async function getLang(): Promise<Lang> {
  const store = await cookies();
  const v = store.get("toh_lang")?.value;
  return (LANGS as readonly string[]).includes(v ?? "") ? (v as Lang) : "en";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: (key: DictKey) => translate(lang, key) };
}

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export interface TimeContext {
  hour: number;
  part: DayPart;
  atmosphere: "morning" | "day" | "evening";
  timeZone: string;
}

/** Local time of the visitor (timezone from a cookie set client-side; defaults to India). */
export async function getTimeContext(now = new Date()): Promise<TimeContext> {
  const store = await cookies();
  let timeZone = store.get("toh_tz")?.value || "Asia/Kolkata";
  let hour: number;
  try {
    hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now));
  } catch {
    timeZone = "Asia/Kolkata";
    hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now));
  }
  const part: DayPart = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : hour >= 17 && hour < 22 ? "evening" : "night";
  const pref = store.get("toh_atmo")?.value; // "light" disables the evening register
  const atmosphere = pref === "light" ? (part === "morning" ? "morning" : "day") : part === "morning" ? "morning" : part === "afternoon" ? "day" : "evening";
  return { hour, part, atmosphere, timeZone };
}
