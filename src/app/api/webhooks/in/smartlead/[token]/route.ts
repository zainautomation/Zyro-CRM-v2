import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { emitDomainEvent } from "@/lib/webhooks";
import { createNotification } from "@/server/services/notifications";

function firstString(...values: unknown[]) {
  for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  return undefined;
}

function normalizePayload(payload: Record<string, unknown>) {
  const event = payload.event as Record<string, unknown> | undefined;
  const lead = (payload.lead as Record<string, unknown> | undefined) || (event?.lead as Record<string, unknown> | undefined) || (payload.data as Record<string, unknown> | undefined)?.lead as Record<string, unknown> | undefined;
  const data = payload.data as Record<string, unknown> | undefined;
  const email = firstString(payload.email, payload.lead_email, lead?.email, lead?.work_email, lead?.personal_email, event?.email, data?.email)?.toLowerCase();
  const firstName = firstString(payload.first_name, payload.firstName, lead?.first_name, lead?.firstName);
  const lastName = firstString(payload.last_name, payload.lastName, lead?.last_name, lead?.lastName);
  const companyName = firstString(payload.company, payload.company_name, payload.companyName, lead?.company, lead?.company_name, lead?.companyName);
  const domain = firstString(payload.domain, payload.company_domain, lead?.domain, lead?.company_domain)?.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  const category = firstString(payload.category, payload.lead_category, payload.category_name, event?.category, lead?.category);
  const externalLeadId = firstString(payload.lead_id, payload.leadId, lead?.id, lead?.lead_id, event?.lead_id);
  const campaignId = firstString(payload.campaign_id, payload.campaignId, lead?.campaign_id, lead?.campaignId, event?.campaign_id);
  const campaignName = firstString(payload.campaign_name, payload.campaignName, lead?.campaign_name, lead?.campaignName);
  const reply = firstString(payload.reply, payload.reply_text, payload.replyText, payload.reply_body, lead?.reply, lead?.reply_text);
  return { email, firstName, lastName, companyName, domain, category, externalLeadId, campaignId, campaignName, reply };
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const integration = await prisma.incomingWebhook.findFirst({ where: { tokenHash, active: true } });
  if (!integration) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Unknown webhook token" } }, { status: 401 });

  const raw = await request.text();
  let payload: Record<string, unknown> = {};
  try { payload = raw ? JSON.parse(raw) as Record<string, unknown> : {}; } catch { payload = {}; }
  const normalized = normalizePayload(payload);
  let categories: string[] = [];
  try { categories = JSON.parse(integration.mappedCategories) as string[]; } catch { categories = ["Interested", "Meeting Booked"]; }

  if (!normalized.category || !categories.includes(normalized.category)) {
    await prisma.incomingWebhookDelivery.create({ data: { incomingWebhookId: integration.id, leadEmail: normalized.email, category: normalized.category, result: `Ignored: category not mapped`, payload: raw.slice(0, 10000) } });
    return NextResponse.json({ accepted: true, result: "Ignored" });
  }
  if (!normalized.email) {
    await prisma.incomingWebhookDelivery.create({ data: { incomingWebhookId: integration.id, category: normalized.category, result: "Failed: missing lead email", payload: raw.slice(0, 10000) } });
    return NextResponse.json({ accepted: true, result: "Failed" });
  }

  try {
    let contact = await prisma.contact.findFirst({ where: { workspaceId: integration.workspaceId, email: normalized.email } });
    if (!contact) {
      let company = normalized.domain ? await prisma.company.findFirst({ where: { workspaceId: integration.workspaceId, domain: normalized.domain } }) : null;
      if (!company && normalized.domain) company = await prisma.company.create({ data: { workspaceId: integration.workspaceId, name: normalized.companyName || normalized.domain, domain: normalized.domain } });
      contact = await prisma.contact.create({ data: { workspaceId: integration.workspaceId, firstName: normalized.firstName, lastName: normalized.lastName, email: normalized.email, companyId: company?.id, ownerId: undefined, lifecycleStage: "Lead" } });
    }

    let lead = normalized.externalLeadId
      ? await prisma.lead.findFirst({ where: { workspaceId: integration.workspaceId, externalLeadId: normalized.externalLeadId } })
      : await prisma.lead.findFirst({ where: { workspaceId: integration.workspaceId, contactId: contact.id, status: { notIn: ["Qualified", "Unqualified"] } } });
    const existing = Boolean(lead);
    const ownerId = contact.ownerId || undefined;
    if (lead) {
      lead = await prisma.lead.update({ where: { id: lead.id }, data: { status: "Attempting", leadType: "OUTBOUND", source: "Smartlead positive reply", externalSource: "smartlead", externalLeadId: normalized.externalLeadId || lead.externalLeadId, externalCampaignId: normalized.campaignId || lead.externalCampaignId, ownerId: lead.ownerId || ownerId, contactOwnerId: lead.contactOwnerId || ownerId, score: { increment: 20 } } });
    } else {
      lead = await prisma.lead.create({ data: { workspaceId: integration.workspaceId, contactId: contact.id, companyId: contact.companyId, status: "Attempting", leadType: "OUTBOUND", source: "Smartlead positive reply", externalSource: "smartlead", externalLeadId: normalized.externalLeadId, externalCampaignId: normalized.campaignId, ownerId, contactOwnerId: ownerId, score: 20 } });
      await prisma.task.create({ data: { workspaceId: integration.workspaceId, title: "Reply to positive response", type: "Call", assigneeId: ownerId, leadId: lead.id, dueAt: new Date(Date.now() + 60 * 60 * 1000), status: "Not started" } });
    }
    if (normalized.reply) await prisma.activity.create({ data: { workspaceId: integration.workspaceId, type: "email_reply", body: normalized.reply, contactId: contact.id, leadId: lead.id } });
    if (!existing && ownerId) {
      await createNotification({
        workspaceId: integration.workspaceId,
        userId: ownerId,
        title: "New positive Smartlead reply",
        body: `${normalized.email} replied “${normalized.category}”.`,
        href: `/leads/${lead.id}`,
      });
    }
    await emitDomainEvent(integration.workspaceId, existing ? "lead.updated" : "lead.created", { object: lead });
    await prisma.incomingWebhookDelivery.create({ data: { incomingWebhookId: integration.id, leadEmail: normalized.email, category: normalized.category, result: existing ? "Existing lead updated" : "Lead created", payload: raw.slice(0, 10000) } });
    return NextResponse.json({ accepted: true, result: existing ? "Updated" : "Created", leadId: lead.id });
  } catch (error) {
    await prisma.incomingWebhookDelivery.create({ data: { incomingWebhookId: integration.id, leadEmail: normalized.email, category: normalized.category, result: `Failed: ${error instanceof Error ? error.message : "Processing error"}`, payload: raw.slice(0, 10000) } });
    return NextResponse.json({ accepted: true, result: "Failed" });
  }
}
