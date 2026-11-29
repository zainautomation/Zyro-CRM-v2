import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

export default async function HomePage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "reports", "view", undefined, user.id)) return null;
  const now = new Date();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const [tasks, leads, dealsClosing] = await Promise.all([
    prisma.task.count({ where: { workspaceId: user.workspaceId, assigneeId: user.id, status: { not: "Done" } } }),
    prisma.lead.count({ where: { workspaceId: user.workspaceId, createdAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) } } }),
    prisma.deal.count({ where: { workspaceId: user.workspaceId, closeDate: { gte: now, lte: monthEnd } } }),
  ]);
  const amountVisible = (permissions.deals as { dealAmount?: { view?: boolean } } | undefined)?.dealAmount?.view === true;
  const openDeals = await prisma.deal.findMany({ where: { workspaceId: user.workspaceId }, include: { stage: true } });
  const openValue = amountVisible ? openDeals.filter((deal) => !deal.stage.isWon && !deal.stage.isLost).reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;
  return (
    <div className="p-7">
      <div className="mb-6 flex items-end justify-between">
        <div><p className="text-sm text-slate-500">Workspace overview</p><h1 className="mt-1 text-2xl font-semibold">Good morning</h1></div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[["My tasks", tasks, "Open assigned tasks"], ["Deals closing this month", dealsClosing, "Scheduled this month"], ["New leads", leads, "Created this month"], ["Open pipeline", amountVisible ? `$${openValue?.toLocaleString()}` : "Hidden", "Value based on deal access"]].map(([title, value, caption]) => (
          <section key={String(title)} className="min-h-36 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
            <p className="mt-8 text-3xl font-semibold text-slate-950">{value}</p>
            <p className="mt-1 text-xs text-slate-400">{caption}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
