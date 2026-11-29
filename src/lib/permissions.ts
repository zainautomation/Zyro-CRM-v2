export type RecordScope = "NONE" | "OWN" | "TEAM" | "ALL";
export type ModuleAction = "view" | "create" | "edit" | "delete" | "export" | "import" | "assign";

export type Permissions = Record<string, Record<string, boolean | RecordScope | unknown>>;

export function parsePermissions(raw: string): Permissions {
  try {
    return JSON.parse(raw) as Permissions;
  } catch {
    return {};
  }
}

export function authorize(
  permissions: Permissions,
  resource: string,
  action: ModuleAction,
  recordOwnerId?: string,
  userId?: string,
  teamIds: string[] = [],
  recordTeamId?: string,
) {
  if (resource.startsWith("admin.")) {
    const key = resource.slice("admin.".length);
    return permissions.admin?.[key] === true;
  }

  const modulePermissions = permissions[resource];
  if (!modulePermissions) return false;
  if (action === "create" || action === "export" || action === "import" || action === "assign") {
    return modulePermissions[action] === true;
  }

  const scope = modulePermissions[action];
  if (scope === "ALL") return true;
  if (scope === "OWN") return Boolean(recordOwnerId && userId && recordOwnerId === userId);
  if (scope === "TEAM") return Boolean(recordTeamId && teamIds.includes(recordTeamId));
  return false;
}
