import { revalidatePath } from "next/cache";
import { randomBytes, createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { cookies } from "next/headers";

export default async function ApiKeysPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "admin.integrations", "view")) return null;
  const [keys, roles, usage] = await Promise.all([
    prisma.apiKey.findMany({ where: { workspaceId: user.workspaceId }, include: { role: true }, orderBy: { id: "desc" } }),
    prisma.role.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { name: "asc" } }),
    prisma.apiUsage.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  const cookieStore = await cookies();
  const createdKey = cookieStore.get("crm_created_api_key")?.value;
  cookieStore.delete("crm_created_api_key");

  async function createKey(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "admin.integrations", "create")) return;
    const roleId = String(formData.get("roleId"));
    const key = `crm_live_${randomBytes(24).toString("hex")}`;
    await prisma.apiKey.create({ data: { workspaceId: current.workspaceId, name: String(formData.get("name") || "API key"), keyHash: createHash("sha256").update(key).digest("hex"), prefix: key.slice(0, 12), roleId } });
    (await cookies()).set("crm_created_api_key", key, { httpOnly: true, sameSite: "lax", path: "/admin/api-keys", maxAge: 300 });
    revalidatePath("/admin/api-keys");
  }

  async function revokeKey(formData: FormData) {
    "use server";
    await prisma.apiKey.update({ where: { id: String(formData.get("id")) }, data: { revokedAt: new Date() } });
    revalidatePath("/admin/api-keys");
  }

  return <div className="p-7"><div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">API Keys</h1></div>{createdKey&&<div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"><strong>API key created.</strong><p className="mt-1">Copy it now; it will not be shown again.</p><code className="mt-2 block break-all rounded bg-white p-3 font-mono text-xs">{createdKey}</code></div>}<form action={createKey} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-5"><input name="name" required placeholder="Key name" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><select name="roleId" className="h-10 rounded-lg border border-slate-300 px-3 text-sm">{roles.map(role=><option key={role.id} value={role.id}>{role.name}</option>)}</select><button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create key</button></form><div className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Name</th><th>Prefix</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>{keys.map(key=><tr key={key.id} className="border-b border-slate-100"><td className="px-5 py-4">{key.name}</td><td className="font-mono text-xs">{key.prefix}…</td><td>{key.role.name}</td><td>{key.revokedAt?"Revoked":"Active"}</td><td className="pr-5">{!key.revokedAt&&<form action={revokeKey}><input type="hidden" name="id" value={key.id}/><button className="text-xs text-red-600">Revoke</button></form>}</td></tr>)}</tbody></table></div><section className="rounded-xl border border-slate-200 bg-white"><h2 className="border-b px-5 py-4 font-semibold">API usage</h2>{usage.map(item=><div key={item.id} className="flex border-b px-5 py-3 text-sm last:border-0"><span className="w-20 font-medium">{item.method}</span><span className="flex-1 font-mono text-xs">{item.path}</span><span className="mr-5">{item.status}</span><span className="text-xs text-slate-400">{item.createdAt.toLocaleString()}</span></div>)}</section></div>;
}
