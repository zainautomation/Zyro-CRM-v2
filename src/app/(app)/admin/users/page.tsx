import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

const createSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email(),
  roleId: z.string().min(1),
});

export default async function UsersPage() {
  const viewer = await getSession();
  if (!viewer) return null;
  const permissions = parsePermissions(viewer.role.permissions);
  if (!authorize(permissions, "admin.users", "view")) return null;

  const [users, roles] = await Promise.all([
    prisma.user.findMany({ where: { workspaceId: viewer.workspaceId }, include: { role: true }, orderBy: { createdAt: "desc" } }),
    prisma.role.findMany({ where: { workspaceId: viewer.workspaceId }, orderBy: { name: "asc" } }),
  ]);

  async function createUser(formData: FormData) {
    "use server";
    const parsed = createSchema.safeParse({ name: formData.get("name"), email: formData.get("email"), roleId: formData.get("roleId") });
    if (!parsed.success) return;
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "admin.users", "create")) return;
    const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
    await prisma.user.create({
      data: { workspaceId: current.workspaceId, name: parsed.data.name, email: parsed.data.email.toLowerCase(), roleId: parsed.data.roleId, passwordHash, status: "ACTIVE" },
    });
    revalidatePath("/admin/users");
  }

  async function setStatus(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "admin.users", "edit")) return;
    const id = String(formData.get("id"));
    const status = String(formData.get("status"));
    await prisma.user.update({ where: { id }, data: { status } });
    revalidatePath("/admin/users");
  }

  return (
    <div className="p-7">
      <div className="mb-6 flex items-center justify-between">
        <div><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">Users & Teams</h1></div>
      </div>
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold">Create user</h2>
        <form action={createUser} className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-slate-600">Name<input name="name" required className="mt-1 h-10 w-44 rounded-lg border border-slate-300 px-3" /></label>
          <label className="text-xs font-medium text-slate-600">Email<input name="email" type="email" required className="mt-1 h-10 w-56 rounded-lg border border-slate-300 px-3" /></label>
          <label className="text-xs font-medium text-slate-600">Role<select name="roleId" required className="mt-1 h-10 w-40 rounded-lg border border-slate-300 px-3">{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>
          <button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create user</button>
        </form>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">User</th><th>Role</th><th>Status</th><th>Last login</th><th className="pr-5 text-right">Action</th></tr></thead>
          <tbody>{users.map((user) => (
            <tr key={user.id} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4"><div className="font-medium">{user.name}</div><div className="text-xs text-slate-500">{user.email}</div></td><td>{user.role.name}</td><td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{user.status}</span></td><td className="text-slate-500">{user.lastLoginAt ? new Intl.DateTimeFormat("en").format(user.lastLoginAt) : "Never"}</td><td className="pr-5 text-right"><form action={setStatus}><input type="hidden" name="id" value={user.id} /><input type="hidden" name="status" value={user.status === "ACTIVE" ? "DEACTIVATED" : "ACTIVE"} /><button className="text-xs font-medium text-[#d84d1f]">{user.status === "ACTIVE" ? "Deactivate" : "Reactivate"}</button></form></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
