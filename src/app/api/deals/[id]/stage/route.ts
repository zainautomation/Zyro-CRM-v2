import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required" } }, { status: 401 });
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "deals", "edit", undefined, user.id)) return NextResponse.json({ error: { code: "FORBIDDEN", message: "Permission denied" } }, { status: 403 });
  const { id } = await params;
  const body = await request.json().catch(() => null) as { stageId?: string } | null;
  if (!body?.stageId) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "stageId is required" } }, { status: 422 });
  const deal = await prisma.deal.findFirst({ where: { id, workspaceId: user.workspaceId } });
  if (!deal) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Deal not found" } }, { status: 404 });
  const stage = await prisma.stage.findFirst({ where: { id: body.stageId, pipelineId: deal.pipelineId } });
  if (!stage) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid stage" } }, { status: 422 });
  await prisma.$transaction([
    prisma.stageHistory.updateMany({ where: { dealId: id, exitedAt: null }, data: { exitedAt: new Date() } }),
    prisma.deal.update({ where: { id }, data: { stageId: stage.id } }),
    prisma.stageHistory.create({ data: { dealId: id, stageId: stage.id } }),
  ]);
  await prisma.activity.create({ data: { workspaceId: user.workspaceId, type: "stage_change", body: `Deal moved to ${stage.name}`, dealId: id, userId: user.id } });
  return NextResponse.json({ ok: true, stageId: stage.id });
}
