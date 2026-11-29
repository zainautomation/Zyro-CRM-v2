import Link from "next/link";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "@/server/services/notifications";

export const instant = false;

export default async function NotificationsPage() {
  const user = await getSession();
  if (!user) return null;
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "notifications", "view", user.id, user.id)) return null;
  const notifications = await listNotifications(user.workspaceId, user.id);
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  async function markRead(formData: FormData) {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "notifications", "edit", current.id, current.id)) return;
    const notificationId = String(formData.get("notificationId") || "");
    const result = await markNotificationRead(current.workspaceId, current.id, notificationId);
    if (result.count > 0) {
      await prisma.activity.create({
        data: { workspaceId: current.workspaceId, userId: current.id, type: "notification_read", body: "Marked a notification as read" },
      });
    }
    revalidatePath("/notifications");
    revalidatePath("/", "layout");
  }

  async function markAllRead() {
    "use server";
    const current = await getSession();
    if (!current) return;
    const currentPermissions = parsePermissions(current.role.permissions);
    if (!authorize(currentPermissions, "notifications", "edit", current.id, current.id)) return;
    const result = await markAllNotificationsRead(current.workspaceId, current.id);
    if (result.count > 0) {
      await prisma.activity.create({
        data: { workspaceId: current.workspaceId, userId: current.id, type: "notifications_read_all", body: `Marked ${result.count} notifications as read` },
      });
    }
    revalidatePath("/notifications");
    revalidatePath("/", "layout");
  }

  return (
    <div className="mx-auto max-w-4xl p-7">
      <div className="mb-6 flex items-end justify-between">
        <div><p className="text-sm text-slate-500">Updates</p><h1 className="mt-1 text-2xl font-semibold">Notifications</h1></div>
        {unreadCount > 0 && <form action={markAllRead}><button className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium">Mark all as read</button></form>}
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {notifications.map((notification) => (
          <article key={notification.id} className={`flex gap-4 border-b border-slate-100 p-5 last:border-0 ${notification.readAt ? "" : "bg-orange-50/60"}`}>
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? "bg-slate-200" : "bg-[#ff6b35]"}`} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{notification.title}</p>
              {notification.body && <p className="mt-1 text-sm text-slate-500">{notification.body}</p>}
              <time className="mt-2 block text-xs text-slate-400">{notification.createdAt.toLocaleString()}</time>
            </div>
            <div className="flex items-start gap-3">
              {notification.href && <Link href={notification.href} className="text-sm font-medium text-[#d84d1f]">Open</Link>}
              {!notification.readAt && <form action={markRead}><input type="hidden" name="notificationId" value={notification.id} /><button className="whitespace-nowrap text-sm text-slate-500">Mark read</button></form>}
            </div>
          </article>
        ))}
        {notifications.length === 0 && <div className="py-16 text-center text-sm text-slate-400">You’re all caught up.</div>}
      </div>
    </div>
  );
}
