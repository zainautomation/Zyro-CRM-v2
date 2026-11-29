import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize({ ...permissions, admin: { access: permissions.admin?.access === true } }, "admin.access", "view")) redirect("/home");
  return <>{children}</>;
}
