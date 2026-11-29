import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export default async function ListsPage() {
  const user = await getSession();
  if (!user) return null;
  const lists = await prisma.marketingList.findMany({ where: { workspaceId: user.workspaceId }, orderBy: { createdAt: "desc" } });
  async function createList(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const name = String(formData.get("name") || "").trim();
    if (!name) return;
    await prisma.marketingList.create({ data: { workspaceId: current.workspaceId, name, type: String(formData.get("type") || "static"), rules: JSON.stringify(String(formData.get("rules") || "").split(",").map((rule) => rule.trim()).filter(Boolean)) } });
    revalidatePath("/marketing/lists");
  }
  return <div className="p-7"><div className="mb-5"><p className="text-sm text-slate-500">Marketing</p><h1 className="text-2xl font-semibold">Lists</h1></div><nav className="mb-5 flex gap-6 border-b border-slate-200 text-sm"><a href="/marketing/email" className="pb-3 text-slate-500">Email</a><a href="/marketing/lists" className="border-b-2 border-[#ff6b35] pb-3 font-semibold">Lists</a><a href="/marketing/forms" className="pb-3 text-slate-500">Forms</a><a href="/marketing/sequences" className="pb-3 text-slate-500">Sequences</a></nav><form action={createList} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-5"><input name="name" required placeholder="List name" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><select name="type" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"><option value="static">Static</option><option value="dynamic">Dynamic</option></select><input name="rules" placeholder="Lifecycle:Customer, Source:Website" className="h-10 w-72 rounded-lg border border-slate-300 px-3 text-sm"/><button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create list</button></form><div className="grid gap-3 md:grid-cols-3">{lists.map(list=><section key={list.id} className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">{list.name}</h2><p className="mt-2 text-xs capitalize text-slate-500">{list.type} list</p><p className="mt-3 text-xs text-slate-400">{JSON.parse(list.rules).join(", ")||"No rules"}</p></section>)}</div></div>;
}
