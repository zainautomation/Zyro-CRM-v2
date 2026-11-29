import Link from "next/link";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function ContactImportPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "contacts", "import")) return null;

  async function importContacts(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "contacts", "import")) return;
    const file = formData.get("file");
    if (!(file instanceof File)) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) return;
    const parseRow = (line: string) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((cell) => cell.replace(/,$/, "").replace(/^"|"$/g, "").replaceAll('""', '"')) ?? [];
    const headers = parseRow(lines[0]).map((header) => header.trim());
    const created: string[] = [];
    const duplicates: string[] = [];
    for (const line of lines.slice(1)) {
      const values = parseRow(line);
      const row = Object.fromEntries(headers.map((header, index) => [header.trim().toLowerCase(), values[index]?.trim()]));
      const email = row.email?.toLowerCase() || null;
      if (email) {
        const existing = await prisma.contact.findFirst({ where: { workspaceId: current.workspaceId, email } });
        if (existing) { duplicates.push(email); continue; }
      }
      let companyId: string | null = null;
      const domain = row.domain?.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase() || email?.split("@")[1];
      if (domain) {
        let company = await prisma.company.findFirst({ where: { workspaceId: current.workspaceId, domain } });
        if (!company) company = await prisma.company.create({ data: { workspaceId: current.workspaceId, name: row.company || domain, domain, ownerId: current.id } });
        companyId = company.id;
      }
      const contact = await prisma.contact.create({
        data: {
          workspaceId: current.workspaceId,
          firstName: row.firstname || row["first name"] || null,
          lastName: row.lastname || row["last name"] || null,
          email,
          phone: row.phone || null,
          lifecycleStage: row.lifecyclestage || row["lifecycle stage"] || "Lead",
          ownerId: current.id,
          companyId,
        },
      });
      created.push(contact.id);
    }
    revalidatePath("/contacts");
  }

  return (
    <div className="p-7">
      <Link href="/contacts" className="text-sm text-slate-500">← Contacts</Link>
      <h1 className="mt-3 text-2xl font-semibold">Import contacts</h1>
      <form action={importContacts} className="mt-6 max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <label className="block text-sm font-medium">CSV file<input name="file" type="file" accept=".csv,text/csv" required className="mt-2 block w-full rounded-lg border border-slate-300 p-2 text-sm" /></label>
        <p className="mt-3 text-xs text-slate-500">Supported columns: firstName, lastName, email, phone, lifecycleStage</p>
        <button className="mt-5 rounded-lg bg-[#ff6b35] px-4 py-2.5 text-sm font-semibold text-white">Import contacts</button>
      </form>
    </div>
  );
}
