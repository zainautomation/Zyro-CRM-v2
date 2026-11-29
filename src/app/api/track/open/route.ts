import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const campaignId = request.nextUrl.searchParams.get("campaign");
  const contactId = request.nextUrl.searchParams.get("contact");
  if (campaignId) {
    const campaign = await prisma.emailCampaign.findUnique({ where: { id: campaignId } });
    if (campaign) {
      await prisma.trackingEvent.create({ data: { workspaceId: campaign.workspaceId, type: "open", campaignId, contactId } });
      await prisma.campaignAnalytics.update({ where: { campaignId }, data: { opens: { increment: 1 } } });
    }
  }
  const pixel = Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64");
  return new NextResponse(pixel, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store" } });
}
