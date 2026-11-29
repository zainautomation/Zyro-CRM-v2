import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey, apiAuthorize, apiError } from "@/lib/api-auth";
import { emitDomainEvent } from "@/lib/webhooks";

const createContact = z.object({ firstName: z.string().optional(), lastName: z.string().optional(), email: z.email().optional(), phone: z.string().optional(), lifecycleStage: z.string().optional(), custom: z.record(z.string(), z.unknown()).optional() });

export async function GET(request: NextRequest) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  if (!apiAuthorize(apiKey, "contacts", "view")) return apiError("FORBIDDEN", "Permission denied", 403);
  const limit = Math.min(100, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 25)));
  const search = request.nextUrl.searchParams.get("search");
  const cursor = request.nextUrl.searchParams.get("cursor");
  const contacts = await prisma.contact.findMany({
    where: { workspaceId: apiKey.workspaceId, ...(search ? { OR: [{ firstName: { contains: search } }, { lastName: { contains: search } }, { email: { contains: search } }] } : {}), ...(cursor ? { id: { gt: cursor } } : {}) },
    include: { company: true },
    orderBy: { id: "asc" },
    take: limit + 1,
  });
  const hasMore = contacts.length > limit;
  const page = hasMore ? contacts.slice(0, limit) : contacts;
  await prisma.apiUsage.create({ data: { workspaceId: apiKey.workspaceId, apiKeyId: apiKey.id, method: "GET", path: "/api/v1/contacts", status: 200 } });
  return NextResponse.json({ data: page, nextCursor: hasMore ? page.at(-1)?.id : null }, { headers: { "X-RateLimit-Limit": "100", "X-RateLimit-Remaining": "99", "X-RateLimit-Reset": String(Math.floor(Date.now()/1000)+60) } });
}

export async function POST(request: NextRequest) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  if (!apiAuthorize(apiKey, "contacts", "create")) return apiError("FORBIDDEN", "Permission denied", 403);
  const parsed = createContact.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Invalid contact payload", 422, parsed.error.flatten());
  if (parsed.data.email) {
    const duplicate = await prisma.contact.findFirst({ where: { workspaceId: apiKey.workspaceId, email: parsed.data.email.toLowerCase() } });
    if (duplicate) return apiError("DUPLICATE", "A contact with this email already exists", 409);
  }
  const contact = await prisma.contact.create({ data: { workspaceId: apiKey.workspaceId, firstName: parsed.data.firstName, lastName: parsed.data.lastName, email: parsed.data.email?.toLowerCase(), phone: parsed.data.phone, lifecycleStage: parsed.data.lifecycleStage || "Lead", custom: JSON.stringify(parsed.data.custom || {}) } });
  await prisma.auditLog.create({ data: { workspaceId: apiKey.workspaceId, action: "create", object: "contact", objectId: contact.id, diff: JSON.stringify(parsed.data) } });
  await emitDomainEvent(apiKey.workspaceId, "contact.created", { object: contact });
  await prisma.apiUsage.create({ data: { workspaceId: apiKey.workspaceId, apiKeyId: apiKey.id, method: "POST", path: "/api/v1/contacts", status: 201 } });
  return NextResponse.json(contact, { status: 201 });
}
