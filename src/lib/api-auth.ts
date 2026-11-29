import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { parsePermissions, authorize, type ModuleAction } from "./permissions";

export async function authenticateApiKey(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer (crm_live_[A-Za-z0-9]+)$/);
  if (!match) return null;
  const keyHash = createHash("sha256").update(match[1]).digest("hex");
  const apiKey = await prisma.apiKey.findFirst({
    where: { keyHash, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    include: { role: true },
  });
  if (!apiKey) return null;
  await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });
  return apiKey;
}

export function apiAuthorize(apiKey: { role: { permissions: string } }, resource: string, action: ModuleAction, recordOwnerId?: string, teamIds: string[] = []) {
  const permissions = parsePermissions(apiKey.role.permissions);
  return authorize(permissions, resource, action, recordOwnerId, undefined, teamIds);
}

export function apiError(code: string, message: string, status = 400, details?: unknown) {
  return Response.json({ error: { code, message, ...(details ? { details } : {}) } }, { status, headers: rateHeaders() });
}

export function rateHeaders() {
  return { "X-RateLimit-Limit": "100", "X-RateLimit-Remaining": "99", "X-RateLimit-Reset": String(Math.floor(Date.now() / 1000) + 60) };
}
