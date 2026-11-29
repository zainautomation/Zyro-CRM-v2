import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Plus, Search } from "lucide-react";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

const companySchema = z.object({ name: z.string().trim().min(1), domain: z.string().trim().optional().or(z.literal("")) });

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "companies", "view", undefined, user.id)) return null;
  const { search } = await searchParams;
  const companies = await prisma.company.findMany({
    where: { workspaceId: user.workspaceId, ...(search ? { OR: [{ name: { contains: search } }, { domain: { contains: search } }] } : {}) },
    include: { _count: { select: { contacts: true } } },
    orderBy: { createdAt: "desc" },
  });

  async function createCompany(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "companies", "create")) return;
    const parsed = companySchema.safeParse({ name: formData.get("name"), domain: formData.get("domain") });
    if (!parsed.success) return;
    const domain = parsed.data.domain?.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") || null;
    if (domain) {
      const existing = await prisma.company.findFirst({ where: { workspaceId: current.workspaceId, domain } });
      if (existing) return;
    }
    const company = await prisma.company.create({ data: { workspaceId: current.workspaceId, name: parsed.data.name, domain, ownerId: current.id } });
    if (domain) {
      await prisma.contact.updateMany({
        where: { workspaceId: current.workspaceId, companyId: null, email: { endsWith: `@${domain}` } },
        data: { companyId: company.id },
      });
    }
    revalidatePath("/companies");
  }

  return (
    <div className="p-7">
      <div className="mb-5 flex items-end justify-between"><div><p className="text-sm text-slate-500">CRM</p><h1 className="mt-1 text-2xl font-semibold">Companies <span className="text-base font-normal text-slate-400">({companies.length})</span></h1></div></div>
      <form action={createCompany} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <input name="name" required placeholder="Company name" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm" />
        <input name="domain" placeholder="Domain" className="h-10 w-64 rounded-lg border border-slate-300 px-3 text-sm" />
        <button className="flex h-10 items-center gap-2 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white"><Plus size={16} /> Create</button>
      </form>
      <form className="relative mb-3"><Search className="absolute left-3 top-3 text-slate-400" size={16} /><input name="search" defaultValue={search} placeholder="Search companies…" className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm" /></form>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Name</th><th>Domain</th><th>Industry</th><th>Contacts</th><th>Lifecycle</th></tr></thead>
          <tbody>{companies.map((company)=><tr key={company.id} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4"><Link href={`/companies/${company.id}`} className="font-medium hover:text-[#d84d1f]">{company.name}</Link></td><td>{company.domain || "-"}</td><td>{company.industry || "-"}</td><td>{company._count.contacts}</td><td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{company.lifecycleStage}</span></td></tr>)}</tbody>
        </table>
        {companies.length === 0 && <div className="py-16 text-center text-sm text-slate-400">No companies found</div>}
      </div>
    </div>
  );
}
