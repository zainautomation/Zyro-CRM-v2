import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function EmailCampaignsPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "marketing", "view")) return null;
  const campaigns = await prisma.emailCampaign.findMany({ where: { workspaceId: user.workspaceId }, include: { analytics: true }, orderBy: { createdAt: "desc" } });

  async function createCampaign(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "marketing", "create")) return;
    const name = String(formData.get("name") || "").trim();
    if (!name) return;
    const campaign = await prisma.emailCampaign.create({ data: { workspaceId: current.workspaceId, name, subject: String(formData.get("subject") || ""), subjectB: String(formData.get("subjectB") || "") || null, html: String(formData.get("html") || "") } });
    await prisma.campaignAnalytics.create({ data: { campaignId: campaign.id } });
    revalidatePath("/marketing/email");
  }

  async function sendCampaign(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "marketing", "edit")) return;
    await prisma.emailCampaign.update({ where: { id: String(formData.get("id")) }, data: { status: "Sent", sentAt: new Date() } });
    await prisma.campaignAnalytics.updateMany({ where: { campaignId: String(formData.get("id")) }, data: { sent: { increment: 1 }, delivered: { increment: 1 } } });
    revalidatePath("/marketing/email");
  }

  return (
    <div className="p-7">
      <div className="mb-5 flex items-end justify-between"><div><p className="text-sm text-slate-500">Marketing</p><h1 className="mt-1 text-2xl font-semibold">Email campaigns</h1></div></div>
      <nav className="mb-5 flex gap-6 border-b border-slate-200 text-sm"><a href="/marketing/email" className="border-b-2 border-[#ff6b35] pb-3 font-semibold">Email</a><a href="/marketing/lists" className="pb-3 text-slate-500">Lists</a><a href="/marketing/forms" className="pb-3 text-slate-500">Forms</a><a href="/marketing/sequences" className="pb-3 text-slate-500">Sequences</a></nav>
      <form action={createCampaign} className="mb-5 rounded-xl border border-slate-200 bg-white p-5"><div className="grid gap-3 md:grid-cols-3"><input name="name" required placeholder="Campaign name" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"/><input name="subject" required placeholder="Subject A" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"/><input name="subjectB" placeholder="Subject B (optional)" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"/></div><textarea name="html" rows={5} placeholder="<h1>Hello {{contact.firstName}}</h1>" className="mt-3 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm"/><div className="mt-3 flex justify-end"><button className="rounded-lg bg-[#ff6b35] px-4 py-2 text-sm font-semibold text-white">Create draft</button></div></form>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Campaign</th><th>Subject</th><th>Status</th><th>Sent / Opened / Clicked</th><th></th></tr></thead><tbody>{campaigns.map(campaign=><tr key={campaign.id} className="border-b border-slate-100"><td className="px-5 py-4 font-medium">{campaign.name}</td><td>{campaign.subject}</td><td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{campaign.status}</span></td><td>{campaign.analytics[0]?`${campaign.analytics[0].sent} / ${campaign.analytics[0].opens} / ${campaign.analytics[0].clicks}`:"0 / 0 / 0"}</td><td className="pr-5">{campaign.status==="Draft"&&<form action={sendCampaign}><input type="hidden" name="id" value={campaign.id}/><button className="text-xs font-semibold text-[#d84d1f]">Send now</button></form>}</td></tr>)}</tbody></table></div>
    </div>
  );
}
