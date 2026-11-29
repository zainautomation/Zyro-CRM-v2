import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { RecordLayout } from "@/components/crm/record-layout";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function ContactRecord({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "contacts", "view", undefined, user.id)) return null;
  const { id } = await params;
  const contact = await prisma.contact.findFirst({ where: { id, workspaceId: user.workspaceId }, include: { company: true, activities: { orderBy: { createdAt: "desc" }, take: 50 } } });
  if (!contact) notFound();
  const customProperties = await prisma.customProperty.findMany({ where: { workspaceId: user.workspaceId, objectType: "contact", archived: false } });
  const customValues = JSON.parse(contact.custom || "{}") as Record<string, unknown>;

  async function addNote(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "contacts", "edit", undefined, current.id)) return;
    const body = String(formData.get("body") || "").trim();
    if (!body) return;
    await prisma.activity.create({ data: { workspaceId: current.workspaceId, type: "note", body, userId: current.id, contactId: id } });
    revalidatePath(`/contacts/${id}`);
  }

  return (
    <RecordLayout
      backHref="/contacts"
      backLabel="Contacts"
      title={[contact.firstName, contact.lastName].filter(Boolean).join(" ") || "Unnamed contact"}
      subtitle={contact.jobTitle || undefined}
      properties={[
        { label: "Email", value: contact.email },
        { label: "Phone", value: contact.phone },
        { label: "Lifecycle stage", value: contact.lifecycleStage },
        { label: "Lead source", value: contact.leadSource },
        { label: "Owner", value: contact.ownerId ? "Workspace owner" : "Unassigned" },
        ...customProperties.map((property) => ({ label: property.name, value: customValues[property.key] ? String(customValues[property.key]) : "-" })),
      ]}
      associations={
        <div>
          <h2 className="mb-4 font-semibold">Associations</h2>
          <div className="rounded-xl border border-slate-200 p-4"><div className="text-xs text-slate-400">Company</div><div className="mt-1 text-sm font-medium">{contact.company?.name || "None"}</div></div>
        </div>
      }
    >
      <div className="bg-white px-7 py-5">
        <div className="flex gap-6 border-b border-slate-200 text-sm">
          {["Overview", "Activities", "Notes", "Emails", "Tasks", "Files"].map((tab) => <button key={tab} className={`pb-3 ${tab === "Overview" ? "border-b-2 border-[#ff6b35] font-semibold text-slate-900" : "text-slate-500"}`}>{tab}</button>)}
        </div>
      </div>
      <div className="p-7">
        <form action={addNote} className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
          <textarea name="body" required rows={3} placeholder="Write a note…" className="w-full resize-none border-0 text-sm outline-none" />
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-3"><button className="rounded-lg bg-[#ff6b35] px-4 py-2 text-sm font-semibold text-white">Add note</button></div>
        </form>
        <div className="space-y-3">
          {contact.activities.map((activity) => (
            <article key={activity.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase text-slate-400">{activity.type}</span><time className="text-xs text-slate-400">{activity.createdAt.toLocaleString()}</time></div>
              <p className="text-sm whitespace-pre-wrap text-slate-700">{activity.body}</p>
            </article>
          ))}
          {contact.activities.length === 0 && <div className="py-12 text-center text-sm text-slate-400">No activity yet</div>}
        </div>
      </div>
    </RecordLayout>
  );
}
