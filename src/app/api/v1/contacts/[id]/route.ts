import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey, apiAuthorize, apiError } from "@/lib/api-auth";
import { emitDomainEvent } from "@/lib/webhooks";

const updateContact = z.object({ firstName: z.string().optional(), lastName: z.string().optional(), email: z.email().optional(), phone: z.string().optional(), lifecycleStage: z.string().optional(), custom: z.record(z.string(), z.unknown()).optional() });

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  const { id } = await params;
  const contact = await prisma.contact.findFirst({ where: { id, workspaceId: apiKey.workspaceId } });
  if (!contact) return apiError("NOT_FOUND", "Contact not found", 404);
  if (!apiAuthorize(apiKey, "contacts", "view", contact.ownerId ?? undefined)) return apiError("FORBIDDEN", "Permission denied", 403);
  return NextResponse.json(contact);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  const { id } = await params;
  const existing = await prisma.contact.findFirst({ where: { id, workspaceId: apiKey.workspaceId } });
  if (!existing) return apiError("NOT_FOUND", "Contact not found", 404);
  if (!apiAuthorize(apiKey, "contacts", "edit", existing.ownerId ?? undefined)) return apiError("FORBIDDEN", "Permission denied", 403);
  const parsed = updateContact.safeParse(await request.json());
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Invalid contact payload", 422, parsed.error.flatten());
  const contact = await prisma.contact.update({ where: { id }, data: { ...parsed.data, email: parsed.data.email?.toLowerCase(), custom: parsed.data.custom ? JSON.stringify(parsed.data.custom) : undefined } });
  await prisma.auditLog.create({ data: { workspaceId: apiKey.workspaceId, action: "update", object: "contact", objectId: id, diff: JSON.stringify(parsed.data) } });
  await emitDomainEvent(apiKey.workspaceId, "contact.updated", { object: contact, previous: existing });
  return NextResponse.json(contact);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  const { id } = await params;
  const existing = await prisma.contact.findFirst({ where: { id, workspaceId: apiKey.workspaceId } });
  if (!existing) return apiError("NOT_FOUND", "Contact not found", 404);
  if (!apiAuthorize(apiKey, "contacts", "delete", existing.ownerId ?? undefined)) return apiError("FORBIDDEN", "Permission denied", 403);
  await prisma.contact.delete({ where: { id } });
  await emitDomainEvent(apiKey.workspaceId, "contact.deleted", { object: existing });
  return new NextResponse(null, { status: 204 });
}
