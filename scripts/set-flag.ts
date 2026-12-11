/**
 * Operator utility: switch a platform feature flag on or off (also possible in
 * /admin/settings). Usage: npx tsx scripts/set-flag.ts payments_upi_direct on|off
 */
import { PrismaClient } from "@prisma/client";
import { FLAG_DEFAULTS } from "../src/lib/platform/flags";

const prisma = new PrismaClient();

async function main() {
  const [key, value] = process.argv.slice(2);
  if (!key || !(key in FLAG_DEFAULTS) || !["on", "off"].includes(value)) {
    console.error(`Usage: npx tsx scripts/set-flag.ts <${Object.keys(FLAG_DEFAULTS).join("|")}> on|off`);
    process.exit(1);
  }
  const enabled = value === "on";
  await prisma.featureFlag.upsert({ where: { key }, update: { enabled }, create: { key, enabled, description: FLAG_DEFAULTS[key as keyof typeof FLAG_DEFAULTS].description } });
  await prisma.auditLog.create({ data: { actorId: null, action: "flag.changed", targetType: "FeatureFlag", targetId: key, meta: { enabled, via: "cli" } } });
  console.log(`${key} is now ${value}.`);
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
