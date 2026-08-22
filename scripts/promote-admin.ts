/**
 * One-off operator utility: promote an existing user to ADMIN by email.
 * Not exposed in the app UI — admin bootstrapping is intentionally a manual,
 * out-of-band step rather than a hidden in-app toggle or seeded credential.
 *
 * Usage: npx tsx scripts/promote-admin.ts someone@example.com
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage: npx tsx scripts/promote-admin.ts <email>");
    process.exit(1);
  }
  const user = await prisma.user.update({ where: { email }, data: { role: "ADMIN" } });
  console.log(`Promoted ${user.email} to ADMIN.`);
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
