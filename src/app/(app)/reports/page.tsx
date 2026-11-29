import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export const instant = false;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "reports", "view")) return null;
  const range = (await searchParams).range || "30";
  const days = Math.max(1, Number(range) || 30);
  const from = new Date();
  from.setDate(from.getDate() - days);
  const where = { workspaceId: user.workspaceId, createdAt: { gte: from } };
  const [contacts, leads, deals, tasks, activities] = await Promise.all([
    prisma.contact.count({ where }),
    prisma.lead.count({ where }),
    prisma.deal.findMany({ where: { workspaceId: user.workspaceId, createdAt: { gte: from } }, include: { stage: true } }),
    prisma.task.count({ where }),
    prisma.activity.count({ where }),
  ]);
  const dealAmountVisible = (permissions.deals as { dealAmount?: { view?: boolean } } | undefined)?.dealAmount?.view === true;
  const openDeals = deals.filter((deal) => !deal.stage.isWon && !deal.stage.isLost);
  const wonDeals = deals.filter((deal) => deal.stage.isWon);
  const lostDeals = deals.filter((deal) => deal.stage.isLost);
  const openValue = dealAmountVisible ? openDeals.reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;
  const wonValue = dealAmountVisible ? wonDeals.reduce((sum, deal) => sum + (deal.amount || 0), 0) : null;
  const closed = wonDeals.length + lostDeals.length;
  const winRate = closed ? Math.round((wonDeals.length / closed) * 100) : 0;

  const csv = [
    "metric,value",
    `contacts,${contacts}`,
    `leads,${leads}`,
    `tasks,${tasks}`,
    `activities,${activities}`,
    `open_deals,${openDeals.length}`,
    `won_deals,${wonDeals.length}`,
    `lost_deals,${lostDeals.length}`,
    `win_rate,${winRate}%`,
    ...(dealAmountVisible ? [`open_value,${openValue || 0}`, `won_value,${wonValue || 0}`] : ["open_value,Hidden", "won_value,Hidden"]),
  ].join("\n");

  return (
    <div className="p-7">
      <div className="mb-5 flex items-end justify-between">
        <div><p className="text-sm text-slate-500">Analytics</p><h1 className="mt-1 text-2xl font-semibold">Reports</h1></div>
        <div className="flex gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1">{["7","30","90"].map((value)=><a key={value} href={`/reports?range=${value}`} className={`rounded-md px-3 py-1.5 text-sm ${range===value?"bg-slate-900 text-white":"text-slate-500"}`}>{value}d</a>)}</div>
          <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download="crm-report.csv" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium">Export CSV</a>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[["Contacts",contacts],["Leads",leads],["Tasks",tasks],["Activities",activities],["Open deals",openDeals.length],["Won deals",wonDeals.length],["Lost deals",lostDeals.length],["Win rate",`${winRate}%`]].map(([label,value])=><section key={String(label)} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold">{value}</p></section>)}
        <section className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Open deal value</p><p className="mt-3 text-2xl font-semibold">{dealAmountVisible?`$${(openValue||0).toLocaleString()}`:"Hidden"}</p></section>
        <section className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Won deal value</p><p className="mt-3 text-2xl font-semibold">{dealAmountVisible?`$${(wonValue||0).toLocaleString()}`:"Hidden"}</p></section>
      </div>
    </div>
  );
}
