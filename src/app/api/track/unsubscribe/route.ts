import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const contactId = request.nextUrl.searchParams.get("contact");
  const campaignId = request.nextUrl.searchParams.get("campaign");
  if (contactId) {
    await prisma.contact.update({ where: { id: contactId }, data: { marketingStatus: "unsubscribed" } });
  }
  if (campaignId) {
    const campaign = await prisma.emailCampaign.findUnique({ where: { id: campaignId } });
    if (campaign) {
      await prisma.trackingEvent.create({ data: { workspaceId: campaign.workspaceId, type: "unsubscribe", campaignId, contactId } });
      await prisma.campaignAnalytics.update({ where: { campaignId }, data: { unsubscribes: { increment: 1 } } });
    }
  }
  return new NextResponse("<main style='font-family:sans-serif;padding:40px'><h1>Unsubscribed</h1><p>You have been removed from marketing emails.</p></main>", { headers: { "Content-Type": "text/html" } });
}
