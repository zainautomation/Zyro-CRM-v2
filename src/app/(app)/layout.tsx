import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  const permissions = parsePermissions(user.role.permissions);
  const canViewNotifications = authorize(permissions, "notifications", "view", user.id, user.id);
  const unreadNotifications = canViewNotifications
    ? await prisma.notification.count({ where: { workspaceId: user.workspaceId, userId: user.id, readAt: null } })
    : 0;
  return <AppShell name={user.name} roleName={user.role.name} permissions={permissions} unreadNotifications={unreadNotifications} canViewNotifications={canViewNotifications}>{children}</AppShell>;
}
