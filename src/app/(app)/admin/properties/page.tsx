import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function PropertiesPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "admin.access", "view")) return null;
  const properties = await prisma.customProperty.findMany({ where: { workspaceId: user.workspaceId, archived: false }, orderBy: [{ objectType: "asc" }, { name: "asc" }] });

  async function createProperty(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const name = String(formData.get("name") || "").trim();
    const objectType = String(formData.get("objectType") || "contact");
    const type = String(formData.get("type") || "text");
    if (!name) return;
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    await prisma.customProperty.create({ data: { workspaceId: current.workspaceId, name, objectType, key, type } });
    revalidatePath("/admin/properties");
  }

  async function archiveProperty(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    await prisma.customProperty.update({ where: { id: String(formData.get("id")) }, data: { archived: true } });
    revalidatePath("/admin/properties");
  }

  return (
    <div className="p-7">
      <div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">Properties</h1></div>
      <form action={createProperty} className="mb-5 flex items-end gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <label className="text-xs font-medium text-slate-600">Label<input name="name" required className="mt-1 h-10 w-52 rounded-lg border border-slate-300 px-3" /></label>
        <label className="text-xs font-medium text-slate-600">Object<select name="objectType" className="mt-1 h-10 rounded-lg border border-slate-300 px-3"><option value="contact">Contact</option><option value="company">Company</option></select></label>
        <label className="text-xs font-medium text-slate-600">Type<select name="type" className="mt-1 h-10 rounded-lg border border-slate-300 px-3"><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="dropdown">Dropdown</option><option value="checkbox">Checkbox</option></select></label>
        <button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Add property</button>
      </form>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Name</th><th>Object</th><th>Type</th><th>Internal key</th><th></th></tr></thead><tbody>{properties.map(property=><tr key={property.id} className="border-b border-slate-100"><td className="px-5 py-4 font-medium">{property.name}</td><td className="capitalize">{property.objectType}</td><td className="capitalize">{property.type}</td><td className="text-slate-400">{property.key}</td><td className="pr-5 text-right"><form action={archiveProperty}><input type="hidden" name="id" value={property.id} /><button className="text-xs text-slate-400 hover:text-red-600">Archive</button></form></td></tr>)}</tbody></table></div>
    </div>
  );
}
