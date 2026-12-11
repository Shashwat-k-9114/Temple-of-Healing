/** All money is stored as integer paise. Never use floats for currency. */
export function formatINR(paise: number, opts: { free?: string } = {}): string {
  if (paise === 0 && opts.free) return opts.free;
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
