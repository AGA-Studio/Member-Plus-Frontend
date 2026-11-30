export const permissions = [
  "checkout",
  "receipts.all",
  "customers.lookup",
  "customers.manage",
  "movements.read",
  "tiers.read",
  "tiers.manage",
  "users.manage",
  "business.manage",
  "ai.chat",
  "platform",
] as const;

export type Permission = (typeof permissions)[number];

export type PermissionHolder = { permissions: readonly Permission[] };

export function toPermissions(value: unknown): Permission[] {
  if (!Array.isArray(value)) return [];

  return permissions.filter((permission) => value.includes(permission));
}

export function can({ permissions: granted }: PermissionHolder, permission: Permission): boolean {
  return granted.includes(permission);
}

export function canUseCounter(holder: PermissionHolder): boolean {
  return can(holder, "checkout") && !can(holder, "business.manage");
}
