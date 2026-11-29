import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Download, Plus, Search } from "lucide-react";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { FilterSelect } from "@/components/crm/filter-select";

export const instant = false;

const contactSchema = z.object({
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  companyId: z.string().optional(),
  lifecycleStage: z.string().min(1),
});

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ search?: string; lifecycle?: string; page?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "contacts", "view", undefined, user.id)) return null;
  const params = await searchParams;
  const page = Math.max(1, Number(params.page || 1));
  const limit = 25;
  const search = params.search?.trim();
  const lifecycle = params.lifecycle?.trim();
  const where = {
    workspaceId: user.workspaceId,
    ...(lifecycle ? { lifecycleStage: lifecycle } : {}),
    ...(search ? { OR: [{ firstName: { contains: search } }, { lastName: { contains: search } }, { email: { contains: search } }] } : {}),
  };
  const [contacts, total] = await Promise.all([
    prisma.contact.findMany({ where, include: { company: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * limit, take: limit }),
    prisma.contact.count({ where }),
  ]);

  async function createContact(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const permissions = parsePermissions(current.role.permissions);
    if (!authorize(permissions, "contacts", "create")) return;
    const parsed = contactSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      companyId: String(formData.get("companyId") || ""),
      lifecycleStage: formData.get("lifecycleStage"),
    });
    if (!parsed.success) return;
    const email = parsed.data.email?.toLowerCase() || null;
    if (email) {
      const duplicate = await prisma.contact.findFirst({ where: { workspaceId: current.workspaceId, email } });
      if (duplicate) return;
    }
    let companyId = parsed.data.companyId || null;
    if (!companyId && email) {
      const domain = email.split("@")[1];
      if (domain) companyId = (await prisma.company.findFirst({ where: { workspaceId: current.workspaceId, domain } }))?.id ?? null;
    }
    await prisma.contact.create({
      data: {
        workspaceId: current.workspaceId,
        firstName: parsed.data.firstName || null,
        lastName: parsed.data.lastName || null,
        email,
        phone: parsed.data.phone || null,
        companyId,
        ownerId: current.id,
        lifecycleStage: parsed.data.lifecycleStage,
      },
    });
    revalidatePath("/contacts");
  }

  async function updateContact(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const permissions = parsePermissions(current.role.permissions);
    if (!authorize(permissions, "contacts", "edit", undefined, current.id)) return;
    const id = String(formData.get("id"));
    const contact = await prisma.contact.findFirst({ where: { id, workspaceId: current.workspaceId } });
    if (!contact) return;
    await prisma.contact.update({
      where: { id },
      data: {
        firstName: String(formData.get("firstName") || "") || null,
        lastName: String(formData.get("lastName") || "") || null,
        email: String(formData.get("email") || "").toLowerCase() || null,
        phone: String(formData.get("phone") || "") || null,
        lifecycleStage: String(formData.get("lifecycleStage") || "Lead"),
      },
    });
    revalidatePath("/contacts");
  }

  async function deleteContact(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const permissions = parsePermissions(current.role.permissions);
    if (!authorize(permissions, "contacts", "delete", undefined, current.id)) return;
    await prisma.contact.deleteMany({ where: { id: String(formData.get("id")), workspaceId: current.workspaceId } });
    revalidatePath("/contacts");
  }

  return (
    <div className="p-7">
      <div className="mb-5 flex items-end justify-between">
        <div><p className="text-sm text-slate-500">CRM</p><h1 className="mt-1 text-2xl font-semibold">Contacts <span className="text-base font-normal text-slate-400">({total})</span></h1></div>
        <div className="flex gap-2">
          <Link href="/contacts/import" className="flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium">Import</Link>
          <a href="/api/contacts/export" className="flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium"><Download size={15} /> Export</a>
        </div>
      </div>
      <form action={createContact} className="mb-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:grid-cols-6">
        <input name="firstName" placeholder="First name" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        <input name="lastName" placeholder="Last name" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        <input name="email" type="email" placeholder="Email" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        <input name="phone" placeholder="Phone" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
        <select name="lifecycleStage" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"><option>Lead</option><option>MQL</option><option>SQL</option><option>Customer</option><option>Other</option></select>
        <button className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#ff6b35] text-sm font-semibold text-white"><Plus size={16} /> Create</button>
      </form>
      <div className="mb-3 flex gap-2">
        <form className="relative flex-1"><Search className="absolute left-3 top-3 text-slate-400" size={16} /><input name="search" defaultValue={search} placeholder="Search contacts…" className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm" /></form>
        <FilterSelect name="lifecycle" defaultValue={lifecycle} className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" options={[{ value: "", label: "All lifecycle stages" }, ...["Lead","MQL","SQL","Opportunity","Customer","Other"].map((value) => ({ value, label: value }))]} />
      </div>
      <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Name</th><th>Email</th><th>Company</th><th>Lifecycle</th><th>Phone</th><th>Last activity</th><th></th></tr></thead>
          <tbody>{contacts.map((contact) => (
            <tr key={contact.id} className="border-b border-slate-100 last:border-0">
              <td className="px-5 py-3"><Link href={`/contacts/${contact.id}`} className="font-medium text-slate-900 hover:text-[#d84d1f]">{[contact.firstName, contact.lastName].filter(Boolean).join(" ") || "Unnamed contact"}</Link></td>
              <td><form action={updateContact} className="flex"><input type="hidden" name="id" value={contact.id} /><input name="email" defaultValue={contact.email || ""} className="h-8 w-44 border-0 bg-transparent text-sm" /><button title="Save" className="sr-only">Save</button></form></td>
              <td className="text-slate-600">{contact.company?.name || "-"}</td>
              <td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{contact.lifecycleStage}</span></td>
              <td className="text-slate-600">{contact.phone || "-"}</td>
              <td className="text-xs text-slate-400">{contact.updatedAt.toLocaleString()}</td>
              <td className="pr-4"><form action={deleteContact}><input type="hidden" name="id" value={contact.id} /><button className="text-xs text-slate-400 hover:text-red-600">Delete</button></form></td>
            </tr>
          ))}</tbody>
        </table>
        {contacts.length === 0 && <div className="py-16 text-center text-sm text-slate-400">No contacts found</div>}
      </div>
      <div className="mt-4 flex justify-end gap-2 text-sm"><Link href={`/contacts?page=${Math.max(1,page-1)}${search ? `&search=${encodeURIComponent(search)}` : ""}`} className="rounded-lg border bg-white px-3 py-2">Previous</Link><Link href={`/contacts?page=${page+1}${search ? `&search=${encodeURIComponent(search)}` : ""}`} className="rounded-lg border bg-white px-3 py-2">Next</Link></div>
    </div>
  );
}
