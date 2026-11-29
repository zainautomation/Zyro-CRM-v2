import { revalidatePath } from "next/cache";
import { randomBytes, createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { signWebhookBody } from "@/lib/webhooks";

export default async function WebhooksPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "admin.integrations", "view")) return null;
  const [outgoing, incoming, deliveries] = await Promise.all([
    prisma.webhook.findMany({ where: { workspaceId: user.workspaceId }, include: { deliveries: { orderBy: { createdAt: "desc" }, take: 10 } } }),
    prisma.incomingWebhook.findMany({ where: { workspaceId: user.workspaceId }, include: { deliveries: { orderBy: { receivedAt: "desc" }, take: 20 } } }),
    prisma.webhookDelivery.findMany({ where: { webhook: { workspaceId: user.workspaceId } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  async function createWebhook(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "admin.integrations", "create")) return;
    const url = String(formData.get("url") || "").trim();
    if (!url) return;
    await prisma.webhook.create({ data: { workspaceId: current.workspaceId, url, description: String(formData.get("description") || ""), secret: randomBytes(32).toString("hex"), events: JSON.stringify(String(formData.get("events") || "contact.created").split(",").map((x) => x.trim()).filter(Boolean)) } });
    revalidatePath("/admin/webhooks");
  }

  async function createIncoming() {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "admin.integrations", "create")) return;
    const token = `crm_in_${randomBytes(24).toString("hex")}`;
    await prisma.incomingWebhook.upsert({
      where: { workspaceId_provider: { workspaceId: current.workspaceId, provider: "smartlead" } },
      update: { tokenHash: createHash("sha256").update(token).digest("hex"), active: true },
      create: { workspaceId: current.workspaceId, provider: "smartlead", tokenHash: createHash("sha256").update(token).digest("hex") },
    });
    revalidatePath("/admin/webhooks");
  }

  async function resendDelivery(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const p = parsePermissions(current.role.permissions);
    if (!authorize(p, "admin.integrations", "edit")) return;
    const delivery = await prisma.webhookDelivery.findUnique({ where: { id: String(formData.get("deliveryId")) }, include: { webhook: true } });
    if (!delivery) return;
    const signed = signWebhookBody(delivery.webhook.secret, delivery.requestBody);
    const response = await fetch(delivery.webhook.url, { method: "POST", headers: { "Content-Type": "application/json", "X-CRM-Signature": signed.header }, body: delivery.requestBody, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    await prisma.webhookDelivery.update({ where: { id: delivery.id }, data: { attempts: { increment: 1 }, statusCode: response?.status, responseBody: response ? (await response.text()).slice(0, 5000) : "Delivery failed" } });
    revalidatePath("/admin/webhooks");
  }

  return (
    <div className="p-7"><div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">Webhooks</h1></div>
      <div className="mb-6 flex gap-6 border-b border-slate-200 text-sm"><button className="border-b-2 border-[#ff6b35] pb-3 font-semibold">Outgoing</button><button className="pb-3 text-slate-500">Incoming</button></div>
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">Create outgoing endpoint</h2><form action={createWebhook} className="mt-4 flex gap-3"><input name="url" type="url" required placeholder="https://example.com/webhook" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><input name="events" defaultValue="contact.created,contact.updated,deal.*" className="h-10 w-72 rounded-lg border border-slate-300 px-3 text-sm"/><button className="h-10 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white">Create endpoint</button></form></section>
      <div className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Endpoint</th><th>Events</th><th>Status</th><th>Failures</th></tr></thead><tbody>{outgoing.map(hook=><tr key={hook.id} className="border-b border-slate-100"><td className="px-5 py-4 font-medium">{hook.url}</td><td className="text-xs text-slate-500">{JSON.parse(hook.events).join(", ")}</td><td><span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700">{hook.active?"Active":"Disabled"}</span></td><td>{hook.failureCount}</td></tr>)}</tbody></table></div>
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Smartlead incoming webhook</h2><form action={createIncoming}><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Create / rotate token</button></form></div>{incoming.map(item=><div key={item.id} className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"><p>Endpoint: <code>/api/webhooks/in/smartlead/&lt;token&gt;</code></p><p className="mt-1 text-xs text-slate-500">{item.deliveries.length} deliveries received</p></div>)}</section>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><h2 className="border-b px-5 py-4 font-semibold">Delivery log</h2>{deliveries.map(delivery=><div key={delivery.id} className="flex items-center border-b px-5 py-3 text-sm last:border-0"><span className="w-48 font-medium">{delivery.eventType}</span><span className="w-20 text-slate-500">{delivery.statusCode||"Failed"}</span><span className="w-24 text-xs text-slate-400">{delivery.attempts} attempt</span><form action={resendDelivery} className="ml-auto"><input type="hidden" name="deliveryId" value={delivery.id}/><button className="mr-4 text-xs font-semibold text-[#d84d1f]">Resend</button></form><span className="text-xs text-slate-400">{delivery.createdAt.toLocaleString()}</span></div>)}</section>
    </div>
  );
}
