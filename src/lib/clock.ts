/** Single source of "now" for server components (keeps render functions pure and makes time mockable in tests). */
export const nowMs = (): number => Date.now();
export const daysAgo = (n: number): Date => new Date(nowMs() - n * 86_400_000);
export const hoursAgo = (n: number): Date => new Date(nowMs() - n * 3_600_000);
