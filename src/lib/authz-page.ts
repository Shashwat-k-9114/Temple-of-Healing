import { redirect } from "next/navigation";
import { getViewer, type Permission, type Viewer } from "@/lib/authz";

/**
 * Page-level guard for admin screens. Server actions keep using
 * `requirePermission` (which throws); pages redirect instead, so a staff member
 * who follows a link outside their role sees a clear notice rather than an
 * error screen.
 */
export async function requirePagePermission(permission: Permission): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/admin");
  if (!viewer.permissions.has(permission)) {
    redirect(permission === "admin.access" || !viewer.permissions.has("admin.access") ? "/" : `/admin?denied=${encodeURIComponent(permission)}`);
  }
  return viewer;
}
