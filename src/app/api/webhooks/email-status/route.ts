import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => null) as { type?: string; campaignId?: string; email?: string } | null;
  if (!payload?.type) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Missing event type" } }, { status: 422 });
  if (payload.campaignId) {
    const campaign = await prisma.emailCampaign.findUnique({ where: { id: payload.campaignId } });
    if (campaign) {
      const analyticsField = payload.type === "bounce" ? "bounces" : payload.type === "complaint" ? "unsubscribes" : null;
      if (analyticsField) await prisma.campaignAnalytics.update({ where: { campaignId: payload.campaignId }, data: { [analyticsField]: { increment: 1 } } });
      await prisma.trackingEvent.create({ data: { workspaceId: campaign.workspaceId, type: payload.type, campaignId: payload.campaignId } });
    }
  }
  if (payload.type === "bounce" && payload.email) await prisma.contact.updateMany({ where: { email: payload.email.toLowerCase(), marketingStatus: { not: "bounced" } }, data: { marketingStatus: "bounced" } });
  return NextResponse.json({ accepted: true });
}
