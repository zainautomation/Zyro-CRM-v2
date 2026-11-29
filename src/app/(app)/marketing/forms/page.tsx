import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export default async function FormsPage() {
  const user = await getSession();
  if (!user) return null;
  const forms = await prisma.marketingForm.findMany({ where: { workspaceId: user.workspaceId }, include: { formSubmissions: { orderBy: { createdAt: "desc" }, take: 5 } }, orderBy: { createdAt: "desc" } });
  async function createForm(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const name = String(formData.get("name") || "").trim();
    if (!name) return;
    await prisma.marketingForm.create({ data: { workspaceId: current.workspaceId, name, fields: JSON.stringify(["firstName","lastName","email","company"]) } });
    revalidatePath("/marketing/forms");
  }
  return <div className="p-7"><div className="mb-5"><p className="text-sm text-slate-500">Marketing</p><h1 className="text-2xl font-semibold">Forms</h1></div><nav className="mb-5 flex gap-6 border-b border-slate-200 text-sm"><a href="/marketing/email" className="pb-3 text-slate-500">Email</a><a href="/marketing/lists" className="pb-3 text-slate-500">Lists</a><a href="/marketing/forms" className="border-b-2 border-[#ff6b35] pb-3 font-semibold">Forms</a><a href="/marketing/sequences" className="pb-3 text-slate-500">Sequences</a></nav><form action={createForm} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-5"><input name="name" required placeholder="Form name" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create form</button></form><div className="grid gap-4 md:grid-cols-2">{forms.map(form=><section key={form.id} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">{form.name}</h2><a href={`/forms/${form.id}`} target="_blank" className="text-xs font-semibold text-[#d84d1f]">Open hosted form</a></div><p className="mt-2 text-sm text-slate-500">{form.submissions} submissions</p><div className="mt-4 space-y-2">{form.formSubmissions.map(submission=><div key={submission.id} className="rounded-lg bg-slate-50 p-3 text-xs"><span className="font-medium">{submission.email}</span><span className="ml-2 text-slate-400">{submission.createdAt.toLocaleString()}</span></div>)}</div></section>)}</div></div>;
}
