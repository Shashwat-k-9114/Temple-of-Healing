import { prisma } from "@/lib/prisma";

/**
 * Feature flags and platform settings, editable by administrators at
 * /admin/settings. Defaults here are the safe values used when a row is
 * missing — every risky capability defaults OFF.
 */
export const FLAG_DEFAULTS = {
  payments_live: { enabled: false, description: "Use the live Razorpay provider instead of test mode. Requires RAZORPAY_KEY_ID/SECRET and legal/finance sign-off." },
  ai_guide: { enabled: true, description: "Temple Guide conversation surface. Stays in safe 'unavailable' mode until a provider with credentials is enabled." },
  demo_content: { enabled: true, description: "Show clearly-labelled demonstration experts, events and courses. Turn OFF before a real launch." },
  clinical_percentage_commission: { enabled: false, description: "Allow % commissions on regulated healthcare consultations. Keep OFF unless approved under applicable professional rules." },
  commons_posting: { enabled: true, description: "Allow signed-in members to post in Temple Commons." },
  expert_applications: { enabled: true, description: "Accept new expert applications." },
  payments_upi_direct: { enabled: false, description: "Offer zero-fee direct UPI to the platform's own UPI ID (UPI_PAYEE_VPA). Real money; each payment is confirmed by finance against the bank statement." },
  upi_direct_marketplace: { enabled: false, description: "Also use direct UPI for sales made on behalf of experts (bookings, expert courses/events). Collecting for third parties may need RBI payment-aggregator authorisation — get legal advice first." },
  social_publishing_api: { enabled: false, description: "Publish to external social platforms via API (requires per-platform credentials). When off, variants are prepared and exported." },
} as const;

export type FlagKey = keyof typeof FLAG_DEFAULTS;

export async function isEnabled(key: FlagKey): Promise<boolean> {
  const row = await prisma.featureFlag.findUnique({ where: { key } });
  return row ? row.enabled : FLAG_DEFAULTS[key].enabled;
}

export const SETTING_DEFAULTS = {
  cancellation_full_refund_hours: 24,
  booking_hold_minutes: 15,
  booking_min_lead_hours: 2,
  ai_daily_message_limit_free: 20,
  ai_daily_message_limit_plus: 100,
  ai_monthly_budget_micros: 50_000_000, // $50 safety ceiling; requests stop past it
  upi_verification_hold_hours: 24, // how long a booking stays reserved while a submitted UPI payment is being verified
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
  const row = await prisma.platformSetting.findUnique({ where: { key } });
  return (row ? (row.value as (typeof SETTING_DEFAULTS)[K]) : SETTING_DEFAULTS[key]);
}
