/**
 * Direct UPI ("zero-fee") payments.
 *
 * The payer sends money straight from any UPI app to the platform's own UPI
 * ID (VPA). There is no gateway in the middle, so there is no per-transaction
 * fee — and also no automatic confirmation: a UPI deep link or QR code has no
 * callback. The payer therefore submits the 12-digit transaction reference
 * (UTR) their app shows, and a finance team member matches it against the
 * bank statement before the purchase is fulfilled.
 *
 * Configuration (both required):
 *   UPI_PAYEE_VPA   e.g. templeofhealing@okaxis  (a business/merchant VPA is strongly recommended)
 *   UPI_PAYEE_NAME  e.g. Temple of Healing
 * plus the `payments_upi_direct` flag switched on by a super-administrator.
 */

const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export interface UpiPayee {
  vpa: string;
  name: string;
}

export function isValidVpa(vpa: string): boolean {
  return VPA_RE.test(vpa);
}

export function upiPayee(): UpiPayee | null {
  const vpa = process.env.UPI_PAYEE_VPA?.trim() ?? "";
  const name = process.env.UPI_PAYEE_NAME?.trim() ?? "";
  if (!vpa || !name || !isValidVpa(vpa)) return null;
  return { vpa, name };
}

export function upiConfigured(): boolean {
  return upiPayee() !== null;
}

/**
 * Short, human-readable reference shown to the payer and put in the UPI
 * transaction note, so finance can find the order on a bank statement.
 * Alphanumeric only (some UPI apps reject punctuation in `tr`).
 */
export function upiReference(paymentId: string): string {
  return `TOH${paymentId.replace(/[^a-zA-Z0-9]/g, "").slice(-10).toUpperCase()}`;
}

/** Formats integer paise as the decimal rupee string UPI expects ("1200.00"). */
export function upiAmount(amountPaise: number): string {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("UPI amount must be a positive whole number of paise.");
  return `${Math.floor(amountPaise / 100)}.${String(amountPaise % 100).padStart(2, "0")}`;
}

/** NPCI UPI linking specification deep link (upi://pay?...). */
export function upiPayUri(params: { payee: UpiPayee; amountPaise: number; reference: string; note: string }): string {
  const q = new URLSearchParams({
    pa: params.payee.vpa,
    pn: params.payee.name,
    am: upiAmount(params.amountPaise),
    cu: "INR",
    tr: params.reference,
    tn: params.note.slice(0, 50),
  });
  // URLSearchParams encodes spaces as "+", which several UPI apps show literally.
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

/** Accepts "4123 5678 9012" or "412356789012"; returns the 12 digits or null. */
export function normaliseUtr(input: string): string | null {
  const digits = (input ?? "").replace(/[\s-]/g, "");
  return /^\d{12}$/.test(digits) ? digits : null;
}
