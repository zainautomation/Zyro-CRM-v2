import { revalidatePath } from "next/cache";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "tasks", "view", undefined, user.id)) return null;
  const { view = "mine" } = await searchParams;
  const now = new Date();
  const today = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate()+1);
  const tasks = await prisma.task.findMany({ where: { workspaceId: user.workspaceId, ...(view==="mine"?{assigneeId:user.id}:view==="overdue"?{dueAt:{lt:today},status:{not:"Done"}}:view==="today"?{dueAt:{gte:today,lt:tomorrow}}:{}) }, orderBy: [{dueAt:"asc"}, {createdAt:"desc"}] });

  async function createTask(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions,"tasks","create")) return;
    const title=String(formData.get("title")||"").trim(); if(!title)return;
    await prisma.task.create({data:{workspaceId:current.workspaceId,title,type:String(formData.get("type")||"To-do"),priority:String(formData.get("priority")||"Medium"),dueAt:String(formData.get("dueAt")||"")?new Date(String(formData.get("dueAt"))):null,assigneeId:current.id}});
    revalidatePath("/tasks");
  }

  async function completeTask(formData: FormData) {
    "use server";
    const current=await getSession(); if(!current)return;
    await prisma.task.update({where:{id:String(formData.get("id"))},data:{status:"Done"}});
    revalidatePath("/tasks");
  }

  return <div className="p-7"><div className="mb-5"><p className="text-sm text-slate-500">Sales</p><h1 className="text-2xl font-semibold">Tasks <span className="text-base font-normal text-slate-400">({tasks.length})</span></h1></div><div className="mb-5 flex gap-5 border-b border-slate-200">{[["mine","My tasks"],["overdue","Overdue"],["today","Due today"],["upcoming","Upcoming"]].map(([value,label])=><a key={value} href={`/tasks?view=${value}`} className={`pb-3 text-sm ${view===value?"border-b-2 border-[#ff6b35] font-semibold":"text-slate-500"}`}>{label}</a>)}</div>
    <form action={createTask} className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white p-4"><input name="title" required placeholder="Task title" className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"/><select name="type" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"><option>To-do</option><option>Call</option><option>Email</option></select><select name="priority" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"><option>Medium</option><option>High</option><option>Low</option></select><input name="dueAt" type="datetime-local" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"/><button className="flex h-10 items-center gap-2 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white"><Plus size={16}/> Create</button></form>
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Task</th><th>Type</th><th>Priority</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>{tasks.map(task=><tr key={task.id} className="border-b border-slate-100"><td className="px-5 py-4 font-medium">{task.title}</td><td>{task.type}</td><td>{task.priority}</td><td className="text-slate-500">{task.dueAt?.toLocaleString()||"-"}</td><td><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{task.status}</span></td><td className="pr-5">{task.status!=="Done"&&<form action={completeTask}><input type="hidden" name="id" value={task.id}/><button className="text-xs font-semibold text-emerald-700">Complete</button></form>}</td></tr>)}</tbody></table>{tasks.length===0&&<div className="py-14 text-center text-sm text-slate-400">No tasks found</div>}</div>
  </div>;
}
