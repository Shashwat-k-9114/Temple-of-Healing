/**
 * Pure pricing math — no I/O, fully unit-tested.
 *
 * Marketplace sale (booking, course, event): the platform keeps a commission
 * (percent and/or fixed software fee) as configured by administrators; tax is
 * computed on the platform's own fee (the expert is responsible for tax on
 * their own service — see README: requires review by a qualified CA before
 * live payments). Platform sale (subscription): the whole amount is platform
 * revenue and tax is computed on it.
 */
export interface CommissionInput {
  percentBps: number;
  fixedFeePaise: number;
  enabled: boolean;
}

export interface TaxInput {
  rateBps: number;
  inclusive: boolean;
  active: boolean;
}

export interface Split {
  amountPaise: number;
  platformFeePaise: number; // platform revenue net of tax
  taxPaise: number;
  expertPayablePaise: number;
}

function taxPortion(gross: number, tax: TaxInput | null): number {
  if (!tax || !tax.active || tax.rateBps <= 0 || gross <= 0) return 0;
  if (tax.inclusive) return Math.round((gross * tax.rateBps) / (10_000 + tax.rateBps));
  return Math.round((gross * tax.rateBps) / 10_000);
}

export function applyCoupon(amountPaise: number, coupon: { percentOff?: number | null; amountOffPaise?: number | null } | null): number {
  if (!coupon) return 0;
  let discount = 0;
  if (coupon.percentOff) discount = Math.floor((amountPaise * Math.min(100, Math.max(0, coupon.percentOff))) / 100);
  else if (coupon.amountOffPaise) discount = coupon.amountOffPaise;
  return Math.min(amountPaise, Math.max(0, discount));
}

export function marketplaceSplit(amountPaise: number, commission: CommissionInput | null, tax: TaxInput | null): Split {
  if (amountPaise < 0) throw new Error("Amount cannot be negative");
  let gross = 0;
  if (commission?.enabled) {
    gross = Math.floor((amountPaise * commission.percentBps) / 10_000) + commission.fixedFeePaise;
  }
  gross = Math.min(gross, amountPaise);
  const taxPaise = Math.min(gross, taxPortion(gross, tax ? { ...tax, inclusive: true } : null));
  const platformFeePaise = gross - taxPaise;
  return { amountPaise, platformFeePaise, taxPaise, expertPayablePaise: amountPaise - gross };
}

export function platformSaleSplit(amountPaise: number, tax: TaxInput | null): Split {
  const taxPaise = taxPortion(amountPaise, tax ? { ...tax, inclusive: true } : null);
  return { amountPaise, platformFeePaise: amountPaise - taxPaise, taxPaise, expertPayablePaise: 0 };
}

/** Splits a refund proportionally across the original postings; the parts always sum to `refundPaise`. */
export function proportionalRefund(original: Split, refundPaise: number): Split {
  if (refundPaise <= 0 || refundPaise > original.amountPaise) throw new Error("Invalid refund amount");
  if (original.amountPaise === 0) return { amountPaise: 0, platformFeePaise: 0, taxPaise: 0, expertPayablePaise: 0 };
  const ratio = refundPaise / original.amountPaise;
  const taxPaise = Math.round(original.taxPaise * ratio);
  const platformFeePaise = Math.round(original.platformFeePaise * ratio);
  const expertPayablePaise = refundPaise - taxPaise - platformFeePaise;
  return { amountPaise: refundPaise, platformFeePaise, taxPaise, expertPayablePaise };
}
