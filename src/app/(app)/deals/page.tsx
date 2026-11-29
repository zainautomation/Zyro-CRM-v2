import { revalidatePath } from "next/cache";
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { DragBoard } from "@/components/crm/drag-board";

export const instant = false;

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "deals", "view", undefined, user.id)) return null;
  const dealAmount = (permissions.deals as { dealAmount?: { view?: boolean } } | undefined)?.dealAmount?.view === true;
  const { view = "board" } = await searchParams;
  const pipeline = await prisma.pipeline.findFirst({ where: { workspaceId: user.workspaceId, objectType: "deal" }, include: { stages: { orderBy: { order: "asc" } } } });
  const deals = await prisma.deal.findMany({ where: { workspaceId: user.workspaceId, ...(dealAmount ? {} : {}) }, include: { stage: true, company: true }, orderBy: { updatedAt: "desc" } });

  async function createDeal(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "deals", "create")) return;
    const name = String(formData.get("name") || "").trim();
    const amountText = String(formData.get("amount") || "").trim();
    const amountPermission = (currentPermissions.deals as { dealAmount?: { edit?: boolean } } | undefined)?.dealAmount?.edit === true;
    const pipelineRow = await prisma.pipeline.findFirst({ where: { workspaceId: current.workspaceId, objectType: "deal" }, include: { stages: { orderBy: { order: "asc" } } } });
    if (!name || !pipelineRow?.stages[0]) return;
    await prisma.deal.create({ data: { workspaceId: current.workspaceId, name, amount: amountPermission && amountText ? Number(amountText) : null, pipelineId: pipelineRow.id, stageId: pipelineRow.stages[0].id, ownerId: current.id } });
    revalidatePath("/deals");
  }

  const openDeals = deals.filter((deal) => !deal.stage.isWon && !deal.stage.isLost);
  const wonDeals = deals.filter((deal) => deal.stage.isWon);
  const lostDeals = deals.filter((deal) => deal.stage.isLost);
  const openValue = dealAmount ? openDeals.reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;
  const wonValue = dealAmount ? wonDeals.reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;

  return (
    <div className="p-7">
      <div className="mb-5 flex items-end justify-between"><div><p className="text-sm text-slate-500">Sales</p><h1 className="mt-1 text-2xl font-semibold">Deals <span className="text-base font-normal text-slate-400">({deals.length})</span></h1></div></div>
      <div className="mb-5 flex items-center border-b border-slate-200">
        {[["board","Board"],["table","Table"],["dashboard","Dashboard"]].map(([value,label])=><Link key={value} href={`/deals?view=${value}`} className={`mr-6 pb-3 text-sm ${view===value?"border-b-2 border-[#ff6b35] font-semibold":"text-slate-500"}`}>{label}</Link>)}
        <form action={createDeal} className="ml-auto mb-3 flex gap-2"><input name="name" required placeholder="Deal name" className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm" /><input name="amount" type="number" placeholder={dealAmount ? "Amount" : "Value hidden"} className="h-9 w-32 rounded-lg border border-slate-300 bg-white px-3 text-sm" /><button className="flex h-9 items-center gap-2 rounded-lg bg-[#ff6b35] px-3 text-sm font-semibold text-white"><Plus size={15} /> Create deal</button></form>
      </div>
      {view === "dashboard" ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[["Open deals",openDeals.length],["Closed won",wonDeals.length],["Closed lost",lostDeals.length],["Win rate",deals.filter(d=>d.stage.isWon||d.stage.isLost).length ? `${Math.round(wonDeals.length/(wonDeals.length+lostDeals.length)*100)}%` : "0%"]].map(([label,value])=><section key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold">{value}</p></section>)}
          {[["Open deal value",openValue],["Won deal value",wonValue]].map(([label,value])=><section key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-2xl font-semibold">{dealAmount ? `$${Number(value||0).toLocaleString()}` : "Hidden"}</p></section>)}
        </div>
      ) : view === "table" ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Name</th><th>Amount</th><th>Stage</th><th>Company</th><th>Close date</th></tr></thead><tbody>{deals.map(deal=><tr key={deal.id} className="border-b border-slate-100"><td className="px-5 py-4"><Link href={`/deals/${deal.id}`} className="font-medium hover:text-[#d84d1f]">{deal.name}</Link></td><td>{dealAmount ? `$${(deal.amount||0).toLocaleString()}` : "Value hidden"}</td><td>{deal.stage.name}</td><td>{deal.company?.name||"-"}</td><td>{deal.closeDate?.toLocaleDateString()||"-"}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          <DragBoard
            endpoint="deals"
            cardBasePath="/deals"
            columns={(pipeline?.stages || []).map((stage) => {
              const stageDeals = deals.filter((deal) => deal.stageId === stage.id);
              const total = dealAmount ? stageDeals.reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;
              return {
                id: stage.id,
                title: stage.name,
                countLabel: `${stageDeals.length} deals · ${dealAmount ? `$${(total || 0).toLocaleString()}` : "Hidden"}`,
                cards: stageDeals.map((deal) => ({
                  id: deal.id,
                  title: deal.name,
                  meta: dealAmount ? `$${(deal.amount || 0).toLocaleString()}` : "Value hidden",
                })),
              };
            })}
          />
        </div>
      )}
    </div>
  );
}
