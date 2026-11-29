import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required" } }, { status: 401 });
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "leads", "edit", undefined, user.id)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Permission denied" } }, { status: 403 });
  const { id } = await params;
  const body = await request.json().catch(() => null) as { status?: string } | null;
  const allowed = ["New", "Attempting", "Connected", "Qualified", "Unqualified"];
  if (!body?.status || !allowed.includes(body.status)) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid lead status" } }, { status: 422 });
  const lead = await prisma.lead.findFirst({ where: { id, workspaceId: user.workspaceId } });
  if (!lead) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Lead not found" } }, { status: 404 });
  await prisma.lead.update({ where: { id }, data: { status: body.status } });
  await prisma.activity.create({ data: { workspaceId: user.workspaceId, type: "lead_status_changed", body: `Lead moved to ${body.status}`, leadId: id, userId: user.id } });
  return NextResponse.json({ ok: true, status: body.status });
}
