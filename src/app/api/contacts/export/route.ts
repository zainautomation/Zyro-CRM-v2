import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorize, parsePermissions } from "@/lib/permissions";

export async function GET() {
  const user = await getSession();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const permissions = parsePermissions(user.role.permissions);
  if (!authorize(permissions, "contacts", "export")) return new NextResponse("Forbidden", { status: 403 });
  const contacts = await prisma.contact.findMany({ where: { workspaceId: user.workspaceId }, include: { company: true }, orderBy: { createdAt: "desc" } });
  const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["firstName","lastName","email","phone","company","lifecycleStage","leadSource"].join(","),
    ...contacts.map((contact) => [contact.firstName, contact.lastName, contact.email, contact.phone, contact.company?.name, contact.lifecycleStage, contact.leadSource].map(escape).join(",")),
  ].join("\n");
  return new NextResponse(rows, { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="contacts.csv"' } });
}
