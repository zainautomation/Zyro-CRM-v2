import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default async function HostedForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await prisma.marketingForm.findUnique({ where: { id } });
  if (!form || !form.active) notFound();
  const formId = form.id;
  const workspaceId = form.workspaceId;
  const formName = form.name;

  async function submit(formData: FormData) {
    "use server";
    if (String(formData.get("website") || "")) return;
    const email = String(formData.get("email") || "").trim().toLowerCase();
    if (!email) return;
    const firstName = String(formData.get("firstName") || "") || null;
    const lastName = String(formData.get("lastName") || "") || null;
    let contact = await prisma.contact.findFirst({ where: { workspaceId, email } });
    if (contact) contact = await prisma.contact.update({ where: { id: contact.id }, data: { firstName: firstName || contact.firstName, lastName: lastName || contact.lastName, lifecycleStage: "Lead", leadSource: "Website form" } });
    else contact = await prisma.contact.create({ data: { workspaceId, email, firstName, lastName, lifecycleStage: "Lead", leadSource: "Website form" } });
    await prisma.activity.create({ data: { workspaceId, type: "form", body: `Submitted form: ${formName}`, contactId: contact.id, meta: JSON.stringify(Object.fromEntries(Array.from(formData.entries()).filter(([key]) => key !== "website"))) } });
    await prisma.formSubmission.create({ data: { formId, email, payload: JSON.stringify(Object.fromEntries(Array.from(formData.entries()).filter(([key]) => key !== "website"))) } });
    await prisma.marketingForm.update({ where: { id: formId }, data: { submissions: { increment: 1 } } });
    await prisma.lead.upsert({
      where: { id: "website-form-" + contact.id },
      update: { source: "Website form", leadType: "INBOUND", score: { increment: 20 } },
      create: { id: "website-form-" + contact.id, workspaceId, contactId: contact.id, companyId: contact.companyId, status: "New", leadType: "INBOUND", source: "Website form", ownerId: contact.ownerId, contactOwnerId: contact.ownerId, score: 20 },
    }).catch(() => undefined);
    const sequence = await prisma.sequence.findFirst({ where: { workspaceId, active: true } });
    if (sequence) await prisma.sequenceEnrollment.upsert({ where: { sequenceId_contactId: { sequenceId: sequence.id, contactId: contact.id } }, update: { status: "Active", nextAt: new Date() }, create: { sequenceId: sequence.id, contactId: contact.id, status: "Active", nextAt: new Date() } });
    revalidatePath("/marketing/forms");
  }

  return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-5"><form action={submit} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl"><h1 className="text-2xl font-semibold">{form.name}</h1><div className="mt-6 space-y-4"><input name="firstName" placeholder="First name" className="h-11 w-full rounded-lg border border-slate-300 px-3"/><input name="lastName" placeholder="Last name" className="h-11 w-full rounded-lg border border-slate-300 px-3"/><input name="email" type="email" required placeholder="Email address" className="h-11 w-full rounded-lg border border-slate-300 px-3"/><input name="company" placeholder="Company" className="h-11 w-full rounded-lg border border-slate-300 px-3"/><input name="website" className="hidden" tabIndex={-1} autoComplete="off"/></div><button className="mt-6 h-11 w-full rounded-lg bg-[#ff6b35] text-sm font-semibold text-white">Submit</button></form></main>;
}
