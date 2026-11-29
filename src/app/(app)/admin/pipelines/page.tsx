import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export default async function PipelinesPage() {
  const user = await getSession();
  if (!user) return null;
  const pipelines = await prisma.pipeline.findMany({ where: { workspaceId: user.workspaceId }, include: { stages: { orderBy: { order: "asc" } } }, orderBy: { createdAt: "asc" } });

  async function addStage(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const pipelineId = String(formData.get("pipelineId"));
    const name = String(formData.get("name") || "").trim();
    if (!name) return;
    const count = await prisma.stage.count({ where: { pipelineId } });
    await prisma.stage.create({ data: { pipelineId, name, order: count, probability: Number(formData.get("probability") || 0) } });
    revalidatePath("/admin/pipelines");
  }

  return <div className="p-7"><div className="mb-6"><p className="text-sm text-slate-500">Admin</p><h1 className="text-2xl font-semibold">Pipelines</h1></div>{pipelines.map(pipeline=><section key={pipeline.id} className="mb-5 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold">{pipeline.name} <span className="ml-2 text-xs uppercase text-slate-400">{pipeline.objectType}</span></h2><div className="mt-4 space-y-2">{pipeline.stages.map(stage=><div key={stage.id} className="flex h-11 items-center rounded-lg border border-slate-200 px-3 text-sm"><span className="mr-3 text-slate-400">{stage.order+1}</span><span className="font-medium">{stage.name}</span><span className="ml-auto text-xs text-slate-500">{stage.probability}%</span>{stage.isWon&&<span className="ml-3 rounded bg-emerald-100 px-2 py-1 text-xs text-emerald-700">Won</span>}{stage.isLost&&<span className="ml-3 rounded bg-red-100 px-2 py-1 text-xs text-red-700">Lost</span>}</div>)}</div><form action={addStage} className="mt-4 flex gap-2"><input type="hidden" name="pipelineId" value={pipeline.id}/><input name="name" required placeholder="New stage" className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><input name="probability" type="number" min="0" max="100" defaultValue="0" className="h-9 w-24 rounded-lg border border-slate-300 px-3 text-sm"/><button className="h-9 rounded-lg border border-slate-300 px-3 text-sm">Add stage</button></form></section>)}</div>;
}
