import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const target = request.nextUrl.searchParams.get("url");
  const campaignId = request.nextUrl.searchParams.get("campaign");
  const contactId = request.nextUrl.searchParams.get("contact");
  if (campaignId) {
    const campaign = await prisma.emailCampaign.findUnique({ where: { id: campaignId } });
    if (campaign) {
      await prisma.trackingEvent.create({ data: { workspaceId: campaign.workspaceId, type: "click", campaignId, contactId, targetUrl: target || undefined } });
      await prisma.campaignAnalytics.update({ where: { campaignId }, data: { clicks: { increment: 1 } } });
    }
  }
  if (!target) return NextResponse.json({ error: { code: "INVALID_URL", message: "Missing target URL" } }, { status: 400 });
  try {
    const url = new URL(target);
    if (url.protocol !== "http:" && url.protocol !== "https:") return NextResponse.json({ error: { code: "INVALID_URL", message: "Unsupported URL" } }, { status: 400 });
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.json({ error: { code: "INVALID_URL", message: "Invalid target URL" } }, { status: 400 });
  }
}
