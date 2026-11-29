import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { RecordLayout } from "@/components/crm/record-layout";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function DealRecord({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "deals", "view", undefined, user.id)) return null;
  const amountVisible = (permissions.deals as { dealAmount?: { view?: boolean } } | undefined)?.dealAmount?.view === true;
  const { id } = await params;
  const deal = await prisma.deal.findFirst({ where: { id, workspaceId: user.workspaceId }, include: { stage: true, pipeline: { include: { stages: { orderBy: { order: "asc" } } } }, company: true, history: { include: { stage: true }, orderBy: { enteredAt: "desc" } }, activities: { orderBy: { createdAt: "desc" } } } });
  if (!deal) notFound();
  const pipelineId = deal.pipelineId;

  async function closeDeal(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "deals", "edit", undefined, current.id)) return;
    const outcome = String(formData.get("outcome"));
    const lostReason = String(formData.get("lostReason") || "").trim();
    if (outcome === "lost" && !lostReason) return;
    const wonStage = await prisma.stage.findFirst({ where: { pipelineId, isWon: true } });
    const lostStage = await prisma.stage.findFirst({ where: { pipelineId, isLost: true } });
    const stage = outcome === "won" ? wonStage : lostStage;
    if (!stage) return;
    await prisma.$transaction([
      prisma.stageHistory.updateMany({ where: { dealId: id, exitedAt: null }, data: { exitedAt: new Date() } }),
      prisma.deal.update({ where: { id }, data: { stageId: stage.id, closeDate: new Date(), lostReason: outcome === "lost" ? lostReason : null, lostNote: outcome === "lost" ? String(formData.get("lostNote") || "") : null } }),
      prisma.stageHistory.create({ data: { dealId: id, stageId: stage.id } }),
      prisma.activity.create({ data: { workspaceId: current.workspaceId, type: outcome === "won" ? "deal_won" : "deal_lost", body: outcome === "won" ? "Deal marked closed won" : `Deal marked closed lost: ${lostReason}`, dealId: id, userId: current.id } }),
    ]);
    revalidatePath(`/deals/${id}`);
  }

  async function reopenDeal() {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "deals", "edit", undefined, current.id) || !((currentPermissions.admin as { access?: boolean } | undefined)?.access)) return;
    const firstOpen = await prisma.stage.findFirst({ where: { pipelineId, isWon: false, isLost: false }, orderBy: { order: "asc" } });
    if (!firstOpen) return;
    await prisma.deal.update({ where: { id }, data: { stageId: firstOpen.id, lostReason: null, lostNote: null } });
    revalidatePath(`/deals/${id}`);
  }

  const closed = deal.stage.isWon || deal.stage.isLost;
  return (
    <RecordLayout backHref="/deals" backLabel="Deals" title={deal.name}
      properties={[{ label: "Contract value", value: amountVisible ? `$${(deal.amount || 0).toLocaleString()}` : "Value hidden" }, { label: "Pipeline", value: deal.pipeline.name }, { label: "Stage", value: deal.stage.name }, { label: "Close date", value: deal.closeDate?.toLocaleDateString() }, { label: "Priority", value: deal.priority }]}
      associations={<div><h2 className="mb-4 font-semibold">Associations</h2><div className="rounded-xl border border-slate-200 p-4"><div className="text-xs text-slate-400">Company</div><div className="mt-1 text-sm font-medium">{deal.company?.name || "None"}</div></div></div>}
    >
      <div className="border-b border-slate-200 bg-white px-7 py-5">
        <div className="mb-5 flex items-center gap-2">{deal.pipeline.stages.map(stage=><div key={stage.id} className={`h-2 flex-1 rounded-full ${stage.order <= deal.stage.order ? stage.isLost ? "bg-red-400" : "bg-[#ff6b35]" : "bg-slate-200"}`} title={stage.name}/>)}</div>
        <div className="flex items-center gap-2">
          {!closed ? <><form action={closeDeal} className="flex items-center gap-2"><input type="hidden" name="outcome" value="won"/><button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">Closed won</button></form><form action={closeDeal} className="flex flex-wrap items-center gap-2"><input type="hidden" name="outcome" value="lost"/><select name="lostReason" required className="h-9 rounded-lg border border-slate-300 px-3 text-sm"><option value="">Lost reason…</option><option>Budget</option><option>Timing</option><option>Competitor</option><option>No response</option><option>Other</option></select><input name="lostNote" placeholder="Optional note" className="h-9 rounded-lg border border-slate-300 px-3 text-sm"/><button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white">Closed lost</button></form></> : <form action={reopenDeal}><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Reopen deal</button></form>}
        </div>
      </div>
      <div className="p-7"><h2 className="mb-3 font-semibold">Stage history</h2><div className="space-y-2">{deal.history.map(item=><div key={item.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm"><span className="font-medium">{item.stage.name}</span><span className="ml-3 text-xs text-slate-400">{item.enteredAt.toLocaleString()}</span></div>)}</div></div>
    </RecordLayout>
  );
}
