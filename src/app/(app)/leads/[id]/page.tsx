import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { RecordLayout } from "@/components/crm/record-layout";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

export default async function LeadRecord({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "leads", "view", undefined, user.id)) return null;
  const { id } = await params;
  const lead = await prisma.lead.findFirst({
    where: { id, workspaceId: user.workspaceId },
  });
  if (!lead) notFound();
  const leadId = lead.id;
  const leadContactId = lead.contactId;
  const leadCompanyId = lead.companyId;
  const leadOwnerId = lead.ownerId;
  const contact = await prisma.contact.findUnique({ where: { id: lead.contactId } });

  async function convertLead() {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "leads", "edit", undefined, current.id)) return;
    const pipeline = await prisma.pipeline.findFirst({
      where: { workspaceId: current.workspaceId, objectType: "deal" },
      include: { stages: { orderBy: { order: "asc" } } },
    });
    if (!pipeline?.stages[0]) return;
    const deal = await prisma.deal.create({
      data: {
        workspaceId: current.workspaceId,
        name: `${[contact?.firstName, contact?.lastName].filter(Boolean).join(" ") || "New"} deal`,
        pipelineId: pipeline.id,
        stageId: pipeline.stages[0].id,
        ownerId: leadOwnerId || current.id,
        companyId: leadCompanyId,
        contacts: { create: { contactId: leadContactId } },
      },
    });
    await prisma.lead.update({ where: { id: leadId }, data: { status: "Qualified", convertedDealId: deal.id } });
    revalidatePath(`/leads/${id}`);
  }

  return (
    <RecordLayout
      backHref="/leads"
      backLabel="Leads"
      title={`Lead ${lead.id.slice(-6)}`}
      subtitle={lead.source || undefined}
      properties={[
        { label: "Lead type", value: lead.leadType },
        { label: "Status", value: lead.status },
        { label: "Source", value: lead.source },
        { label: "Score", value: lead.score },
        { label: "Contact", value: contact ? [contact.firstName, contact.lastName].filter(Boolean).join(" ") || contact.email : "-" },
      ]}
      associations={<div><h2 className="mb-4 font-semibold">Associations</h2><div className="rounded-xl border border-slate-200 p-4 text-sm">{contact?.email || "No contact"}</div></div>}
    >
      <div className="bg-white px-7 py-5">
        {lead.status !== "Qualified" ? (
          <form action={convertLead}><button className="rounded-lg bg-[#ff6b35] px-4 py-2 text-sm font-semibold text-white">Convert to deal</button></form>
        ) : (
          <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-medium text-emerald-700">Qualified</span>
        )}
      </div>
    </RecordLayout>
  );
}
