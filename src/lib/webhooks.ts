import { createHmac, randomUUID } from "node:crypto";
import { prisma } from "./prisma";

export function signWebhookBody(secret: string, body: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return { timestamp, header: `t=${timestamp},v1=${signature}` };
}

export async function emitDomainEvent(workspaceId: string, type: string, data: unknown) {
  const event = { id: `evt_${randomUUID()}`, type, createdAt: new Date().toISOString(), workspaceId, data };
  const body = JSON.stringify(event);
  const webhooks = await prisma.webhook.findMany({ where: { workspaceId, active: true } });
  await Promise.all(webhooks.map(async (webhook) => {
    let events: string[] = [];
    try { events = JSON.parse(webhook.events) as string[]; } catch { events = []; }
    if (!events.includes(type) && !events.includes(type.split(".")[0] + ".*")) return;
    const signed = signWebhookBody(webhook.secret, body);
    const started = Date.now();
    let statusCode: number | undefined;
    let responseBody: string | undefined;
    try {
      const url = new URL(webhook.url);
      const host = url.hostname.toLowerCase();
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported webhook protocol");
      if (host === "localhost" || host.endsWith(".localhost") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) throw new Error("Private webhook targets are blocked");
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-CRM-Signature": signed.header }, body, signal: AbortSignal.timeout(10_000) });
      statusCode = response.status;
      responseBody = (await response.text()).slice(0, 5000);
    } catch (error) {
      responseBody = error instanceof Error ? error.message : "Delivery failed";
    }
    await prisma.webhookDelivery.create({ data: { webhookId: webhook.id, eventId: event.id, eventType: type, statusCode, attempts: 1, durationMs: Date.now() - started, requestBody: body, responseBody } });
  }));
  return event;
}
