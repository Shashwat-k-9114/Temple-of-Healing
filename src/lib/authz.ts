import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { StaffRole } from "@prisma/client";

/**
 * Capability-based authorisation with segregation of duties.
 *
 * `User.role === "ADMIN"` is the super-administrator. Every other staff member
 * holds one or more StaffRole assignments, each of which grants a narrow set
 * of permissions. Deliberately absent from every role: any permission to read
 * private journal entries, AI conversations or consultation notes. Those are
 * owner-only by construction — there is no permission string for them at all.
 */
export type Permission =
  | "admin.access"
  | "users.view"
  | "users.manage_roles"
  | "content.edit"
  | "content.review"
  | "techniques.edit"
  | "evidence.review"
  | "practices.edit"
  | "journeys.edit"
  | "experts.verify"
  | "experts.suspend"
  | "moderation.act"
  | "moderation.appeals"
  | "finance.view"
  | "finance.refund"
  | "finance.verify_payments"
  | "finance.payouts"
  | "finance.plans"
  | "support.tickets"
  | "ai.configure"
  | "ai.evaluate"
  | "events.manage"
  | "courses.review"
  | "platform.settings"
  | "audit.view"
  | "distribution.manage";

const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  EDITOR: [
    "admin.access",
    "content.edit",
    "content.review",
    "techniques.edit",
    "evidence.review",
    "practices.edit",
    "journeys.edit",
    "distribution.manage",
  ],
  MODERATOR: ["admin.access", "moderation.act", "moderation.appeals"],
  VERIFIER: ["admin.access", "experts.verify", "experts.suspend"],
  FINANCE: ["admin.access", "finance.view", "finance.refund", "finance.verify_payments", "finance.payouts", "finance.plans"],
  SUPPORT: ["admin.access", "support.tickets", "users.view"],
  AI_ADMIN: ["admin.access", "ai.configure", "ai.evaluate"],
  EVENTS: ["admin.access", "events.manage", "courses.review"],
};

export const ALL_PERMISSIONS = Array.from(new Set(Object.values(ROLE_PERMISSIONS).flat())).concat([
  "users.manage_roles",
  "platform.settings",
  "audit.view",
]) as Permission[];

export function permissionsFor(isSuperAdmin: boolean, roles: StaffRole[]): Set<Permission> {
  if (isSuperAdmin) return new Set(ALL_PERMISSIONS);
  return new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r] ?? []));
}

export function rolePermissions(role: StaffRole): Permission[] {
  return ROLE_PERMISSIONS[role];
}

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export interface Viewer {
  id: string;
  email: string | null;
  name: string | null;
  isSuperAdmin: boolean;
  isDemoUser: boolean;
  roles: StaffRole[];
  permissions: Set<Permission>;
}

/** Loads the current viewer with roles read fresh from the database (revocation is immediate). */
export async function getViewer(): Promise<Viewer | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, role: true, isDemoUser: true, deletedAt: true, staffRoles: { select: { role: true } } },
  });
  if (!user || user.deletedAt) return null;
  const roles = user.staffRoles.map((r) => r.role);
  const isSuperAdmin = user.role === "ADMIN";
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isSuperAdmin,
    isDemoUser: user.isDemoUser,
    roles,
    permissions: permissionsFor(isSuperAdmin, roles),
  };
}

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw new AuthorizationError("You must be signed in.");
  return viewer;
}

export async function requirePermission(permission: Permission): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.permissions.has(permission)) throw new AuthorizationError();
  return viewer;
}

export function can(viewer: Viewer | null, permission: Permission): boolean {
  return Boolean(viewer?.permissions.has(permission));
}

/** Append-only audit trail. Never store private content in `meta` — identifiers and field names only. */
export async function audit(
  actorId: string | null,
  action: string,
  targetType: string,
  targetId: string | null,
  meta: Record<string, unknown> = {}
) {
  await prisma.auditLog.create({
    data: { actorId, action, targetType, targetId, meta: JSON.parse(JSON.stringify(meta)) },
  });
}
