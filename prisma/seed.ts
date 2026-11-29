import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" }),
});

const all = "ALL";
const permissions = (overrides: Record<string, unknown> = {}) => JSON.stringify({
  contacts: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  companies: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  leads: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  deals: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true, dealAmount: { view: true, edit: true, totals: true, export: true } },
  tasks: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  marketing: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  reports: { view: all, create: true, edit: all, delete: all, export: true, import: true, assign: true },
  notifications: { view: all, edit: "OWN" },
  admin: { access: true, users: true, roles: true, integrations: true, audit: true },
  ...overrides,
});

async function main() {
  const workspace = await prisma.workspace.upsert({
    where: { id: "workspace-main" },
    update: {},
    create: { id: "workspace-main", name: "ZY CRM Workspace" },
  });

  const superRole = await prisma.role.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "Super Admin" } },
    update: { permissions: permissions(), isSystem: true },
    create: { workspaceId: workspace.id, name: "Super Admin", isSystem: true, permissions: permissions() },
  });
  await prisma.role.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "Sales Rep" } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: "Sales Rep",
      permissions: permissions({
        deals: { view: "OWN", create: true, edit: "OWN", delete: "OWN", export: false, import: false, assign: false, dealAmount: { view: false, edit: false, totals: false, export: false } },
        admin: { access: false },
      }),
    },
  });

  await prisma.role.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: "Sales Manager" } },
    update: {},
    create: { workspaceId: workspace.id, name: "Sales Manager", permissions: permissions({ admin: { access: false } }) },
  });

  const passwordHash = await bcrypt.hash("Admin123!", 12);
  await prisma.user.upsert({
    where: { workspaceId_email: { workspaceId: workspace.id, email: "admin@zycrm.local" } },
    update: { roleId: superRole.id, passwordHash, status: "ACTIVE" },
    create: { workspaceId: workspace.id, email: "admin@zycrm.local", name: "Zain Admin", roleId: superRole.id, passwordHash, status: "ACTIVE" },
  });

  const pipeline = await prisma.pipeline.upsert({
    where: { workspaceId_name_objectType: { workspaceId: workspace.id, name: "Sales Pipeline", objectType: "deal" } },
    update: {},
    create: { workspaceId: workspace.id, name: "Sales Pipeline", objectType: "deal" },
  });
  const stages = [
    ["Qualified", 10, false, false],
    ["Meeting", 25, false, false],
    ["Proposal", 50, false, false],
    ["Negotiation", 75, false, false],
    ["Closed won", 100, true, false],
    ["Closed lost", 0, false, true],
  ] as const;
  for (let index = 0; index < stages.length; index++) {
    const [name, probability, isWon, isLost] = stages[index];
    await prisma.stage.upsert({
      where: { id: `${pipeline.id}-${index}` },
      update: { name, probability, isWon, isLost, order: index },
      create: { id: `${pipeline.id}-${index}`, pipelineId: pipeline.id, name, probability, isWon, isLost, order: index },
    });
  }
}

main().finally(() => prisma.$disconnect());
