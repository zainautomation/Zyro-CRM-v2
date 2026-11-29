import { revalidatePath } from "next/cache";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { DragBoard } from "@/components/crm/drag-board";

export const instant = false;

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "leads", "view", undefined, user.id)) return null;
  const { view = "all" } = await searchParams;
  const leads = await prisma.lead.findMany({ where: { workspaceId: user.workspaceId, ...(view === "outbound" ? { leadType: "OUTBOUND" } : view === "inbound" ? { leadType: "INBOUND" } : view === "mine" ? { ownerId: user.id } : view === "unassigned" ? { ownerId: null } : {}) }, orderBy: { createdAt: "desc" } });

  async function createLead(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "leads", "create")) return;
    const contactId = String(formData.get("contactId"));
    if (!await prisma.contact.findFirst({ where: { id: contactId, workspaceId: current.workspaceId } })) return;
    await prisma.lead.create({ data: { workspaceId: current.workspaceId, contactId, leadType: String(formData.get("leadType") || "OUTBOUND"), source: String(formData.get("source") || "") || null, ownerId: current.id, contactOwnerId: current.id, status: "New" } });
    revalidatePath("/leads");
  }

  const contacts = await prisma.contact.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { createdAt: "desc" }, take: 500 });
  const statuses = ["New","Attempting","Connected","Qualified","Unqualified"];
  return (
    <div className="p-7"><div className="mb-5"><p className="text-sm text-slate-500">Sales</p><h1 className="mt-1 text-2xl font-semibold">Leads <span className="text-base font-normal text-slate-400">({leads.length})</span></h1></div>
      <div className="mb-5 flex gap-5 border-b border-slate-200">{[["all","All"],["outbound","Outbound"],["inbound","Inbound"],["mine","My leads"],["unassigned","Unassigned"]].map(([value,label])=><a key={value} href={`/leads?view=${value}`} className={`pb-3 text-sm ${view===value?"border-b-2 border-[#ff6b35] font-semibold":"text-slate-500"}`}>{label}</a>)}</div>
      <form action={createLead} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-4"><select name="contactId" required className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"><option value="">Select contact</option>{contacts.map(contact=><option key={contact.id} value={contact.id}>{[contact.firstName,contact.lastName].filter(Boolean).join(" ")||"Unnamed"} — {contact.email||"No email"}</option>)}</select><select name="leadType" className="h-10 w-36 rounded-lg border border-slate-300 px-3 text-sm"><option>OUTBOUND</option><option>INBOUND</option></select><input name="source" placeholder="Source" className="h-10 w-48 rounded-lg border border-slate-300 px-3 text-sm"/><button className="flex h-10 items-center gap-2 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white"><Plus size={16}/> Create</button></form>
      {view === "all" || view === "outbound" || view === "inbound" || view === "mine" || view === "unassigned" ? (
        <DragBoard
          endpoint="leads"
          cardBasePath="/leads"
          columns={statuses.map((status) => {
            const items = leads.filter((lead) => lead.status === status);
            return {
              id: status,
              title: status,
              countLabel: `${items.length} lead${items.length === 1 ? "" : "s"}`,
              cards: items.map((lead) => ({
                id: lead.id,
                title: `Lead ${lead.id.slice(-6)}`,
                badge: <span className="rounded bg-slate-100 px-2 py-1 text-xs">{lead.leadType}</span>,
                meta: <span>Score {lead.score}</span>,
              })),
            };
          })}
        />
      ) : null}
    </div>
  );
}
