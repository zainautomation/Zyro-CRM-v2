import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export default async function SequencesPage() {
  const user = await getSession();
  if (!user) return null;
  const [sequences, contacts] = await Promise.all([
    prisma.sequence.findMany({ where: { workspaceId: user.workspaceId }, include: { enrollments: true }, orderBy: { createdAt: "desc" } }),
    prisma.contact.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { createdAt: "desc" }, take: 500 }),
  ]);

  async function createSequence(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const name = String(formData.get("name") || "").trim();
    if (!name) return;
    await prisma.sequence.create({ data: { workspaceId: current.workspaceId, name, steps: JSON.stringify([{ type: "email", delayDays: 0, subject: "Hello {{contact.firstName}}" }]) } });
    revalidatePath("/marketing/sequences");
  }

  async function enroll(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const sequenceId = String(formData.get("sequenceId"));
    const contactId = String(formData.get("contactId"));
    await prisma.sequenceEnrollment.upsert({ where: { sequenceId_contactId: { sequenceId, contactId } }, update: { status: "Active" }, create: { sequenceId, contactId, status: "Active", nextAt: new Date() } });
    revalidatePath("/marketing/sequences");
  }

  return <div className="p-7"><div className="mb-5"><p className="text-sm text-slate-500">Marketing</p><h1 className="text-2xl font-semibold">Sequences</h1></div><nav className="mb-5 flex gap-6 border-b border-slate-200 text-sm"><a href="/marketing/email" className="pb-3 text-slate-500">Email</a><a href="/marketing/lists" className="pb-3 text-slate-500">Lists</a><a href="/marketing/forms" className="pb-3 text-slate-500">Forms</a><a href="/marketing/sequences" className="border-b-2 border-[#ff6b35] pb-3 font-semibold">Sequences</a></nav><form action={createSequence} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-5"><input name="name" required placeholder="Sequence name" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create sequence</button></form><div className="space-y-4">{sequences.map(sequence=><section key={sequence.id} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold">{sequence.name}</h2><p className="mt-1 text-xs text-slate-500">{sequence.enrollments.length} enrollments · {sequence.active?"Active":"Paused"}</p></div><form action={enroll} className="flex gap-2"><input type="hidden" name="sequenceId" value={sequence.id}/><select name="contactId" required className="h-9 rounded-lg border border-slate-300 px-3 text-sm"><option value="">Select contact</option>{contacts.map(contact=><option key={contact.id} value={contact.id}>{contact.email||[contact.firstName,contact.lastName].filter(Boolean).join(" ")}</option>)}</select><button className="h-9 rounded-lg border border-slate-300 px-3 text-sm">Enroll</button></form></div></section>)}</div></div>;
}
