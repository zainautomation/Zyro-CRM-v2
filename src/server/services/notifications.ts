import { prisma } from "@/lib/prisma";

export async function listNotifications(workspaceId: string, userId: string) {
  return prisma.notification.findMany({
    where: { workspaceId, userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function createNotification(input: {
  workspaceId: string;
  userId: string;
  title: string;
  body?: string;
  href?: string;
}) {
  return prisma.notification.create({
    data: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      title: input.title,
      body: input.body,
      href: input.href,
    },
  });
}

export async function markNotificationRead(workspaceId: string, userId: string, notificationId: string) {
  return prisma.notification.updateMany({
    where: { id: notificationId, workspaceId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(workspaceId: string, userId: string) {
  return prisma.notification.updateMany({
    where: { workspaceId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}
