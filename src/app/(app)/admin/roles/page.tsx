import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

export default async function RolesPage() {
  const viewer = await getSession();
  if (!viewer) return null;
  const permissions = parsePermissions(viewer.role.permissions);
  if (!authorize(permissions, "admin.roles", "view")) return null;
  const roles = await prisma.role.findMany({ where: { workspaceId: viewer.workspaceId }, orderBy: { name: "asc" } });

  async function createRole(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "admin.roles", "create")) return;
    const name = String(formData.get("name") ?? "").trim();
    if (!name) return;
    await prisma.role.create({ data: { workspaceId: current.workspaceId, name, permissions: JSON.stringify(currentPermissions) } });
    revalidatePath("/admin/roles");
  }

  const modules = ["contacts", "companies", "leads", "deals", "tasks", "marketing", "reports"];
  const actions = ["view", "create", "edit", "delete", "export", "import", "assign"];
  return (
    <div className="p-7">
      <div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">Roles & Permissions</h1></div>
      <form action={createRole} className="mb-5 flex items-end gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <label className="text-xs font-medium text-slate-600">New role name<input name="name" required className="mt-1 h-10 w-64 rounded-lg border border-slate-300 px-3" /></label>
        <button className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Create from current template</button>
      </form>
      <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3 text-left">Module</th>{actions.map((action) => <th key={action} className="px-3 py-3 capitalize">{action}</th>)}</tr></thead>
          <tbody>{modules.map((module) => <tr key={module} className="border-t border-slate-100"><td className="px-5 py-3 font-medium capitalize">{module}</td>{actions.map((action) => <td key={action} className="px-3 text-center"><input type="checkbox" readOnly checked={Boolean((permissions[module] as Record<string, unknown> | undefined)?.[action])} /></td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">{roles.map((role) => <div key={role.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="font-semibold">{role.name}</div><div className="mt-1 text-xs text-slate-500">{role.isSystem ? "System role" : "Custom role"}</div></div>)}</div>
    </div>
  );
}
