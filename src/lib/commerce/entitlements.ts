import { prisma } from "@/lib/prisma";

/**
 * Machine-checked entitlement keys. Plans list which keys they grant; the
 * marketing copy shown to users lives separately in Plan.features.
 */
export const ENTITLEMENTS = {
  premium_practices: "Premium guided practices",
  premium_journeys: "Premium journeys",
  premium_content: "Premium audio and video",
  guide_extended: "Extended Temple Guide allowance",
  journal_insights: "Monthly reflection summaries",
  pro_analytics: "Professional analytics",
  pro_storefront_custom: "Storefront customisation",
  pro_packages: "Consultation packages",
  pro_courses: "Course publishing",
  pro_events: "Event hosting",
  pro_distribution: "Distribution workspace",
} as const;

export type Entitlement = keyof typeof ENTITLEMENTS;

export async function entitlementsFor(userId: string | null | undefined): Promise<Set<Entitlement>> {
  if (!userId) return new Set();
  const subs = await prisma.subscription.findMany({
    where: { userId, status: { in: ["ACTIVE", "TRIALING"] }, currentPeriodEnd: { gt: new Date() } },
    include: { plan: { select: { entitlements: true } } },
  });
  return new Set(subs.flatMap((s) => (s.plan.entitlements as string[]) ?? []) as Entitlement[]);
}

export async function hasEntitlement(userId: string | null | undefined, key: Entitlement): Promise<boolean> {
  return (await entitlementsFor(userId)).has(key);
}
