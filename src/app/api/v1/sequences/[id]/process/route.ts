import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey, apiAuthorize, apiError } from "@/lib/api-auth";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const apiKey = await authenticateApiKey(request);
  if (!apiKey) return apiError("UNAUTHORIZED", "Invalid or expired API key", 401);
  if (!apiAuthorize(apiKey, "marketing", "edit")) return apiError("FORBIDDEN", "Permission denied", 403);
  const { id } = await params;
  const sequence = await prisma.sequence.findFirst({ where: { id, workspaceId: apiKey.workspaceId } });
  if (!sequence) return apiError("NOT_FOUND", "Sequence not found", 404);
  const steps = JSON.parse(sequence.steps) as Array<{ type: string; delayDays: number; subject: string }>;
  const enrollments = await prisma.sequenceEnrollment.findMany({ where: { sequenceId: id, status: "Active", OR: [{ nextAt: null }, { nextAt: { lte: new Date() } }] }, take: 100 });
  for (const enrollment of enrollments) {
    const step = steps[enrollment.step];
    if (!step) {
      await prisma.sequenceEnrollment.update({ where: { id: enrollment.id }, data: { status: "Completed" } });
      continue;
    }
    const contact = await prisma.contact.findUnique({ where: { id: enrollment.contactId } });
    if (!contact || contact.marketingStatus !== "subscribed") {
      await prisma.sequenceEnrollment.update({ where: { id: enrollment.id }, data: { status: "Unenrolled" } });
      continue;
    }
    const nextAt = new Date(Date.now() + (steps[enrollment.step + 1]?.delayDays || 1) * 86400000);
    await prisma.sequenceEnrollment.update({ where: { id: enrollment.id }, data: { step: { increment: 1 }, nextAt } });
  }
  return NextResponse.json({ processed: enrollments.length });
}
