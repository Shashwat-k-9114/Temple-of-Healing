/**
 * Operator utility: grant (or with --revoke, remove) a narrow staff role.
 * Roles are normally managed in /admin/users by a super-administrator; this
 * exists for bootstrapping and automated tests.
 *
 * Usage: npx tsx scripts/grant-staff-role.ts someone@example.com EDITOR [--revoke]
 */
import { PrismaClient, type StaffRole } from "@prisma/client";

const prisma = new PrismaClient();
const ROLES = ["EDITOR", "MODERATOR", "VERIFIER", "FINANCE", "SUPPORT", "AI_ADMIN", "EVENTS"];

async function main() {
  const [email, role, flag] = process.argv.slice(2);
  if (!email || !role || !ROLES.includes(role)) {
    console.error(`Usage: npx tsx scripts/grant-staff-role.ts <email> <${ROLES.join("|")}> [--revoke]`);
    process.exit(1);
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  if (flag === "--revoke") await prisma.staffRoleAssignment.deleteMany({ where: { userId: user.id, role: role as StaffRole } });
  else await prisma.staffRoleAssignment.upsert({ where: { userId_role: { userId: user.id, role: role as StaffRole } }, create: { userId: user.id, role: role as StaffRole, grantedBy: null }, update: {} });
  await prisma.auditLog.create({ data: { actorId: null, action: flag === "--revoke" ? "role.revoked" : "role.granted", targetType: "User", targetId: user.id, meta: { role, via: "cli" } } });
  console.log(`${flag === "--revoke" ? "Revoked" : "Granted"} ${role} for ${email}.`);
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
