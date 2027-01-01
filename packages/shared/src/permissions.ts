/**
 * Role-based access control (RBAC).
 *
 * Roles are assigned per user. Permissions are fine-grained capabilities
 * enforced server-side by the API guard layer; the web/mobile clients use the
 * same map only to hide actions the user cannot perform.
 *
 * Upgrade path: if per-tenant custom roles are ever required, move this map
 * into Role/Permission tables without changing call sites.
 */

export const ROLES = [
  'CUSTOMER',
  'BUSINESS_BUYER',
  'BUSINESS_ADMIN',
  'SUPPORT',
  'ADMIN',
  'SUPER_ADMIN',
] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'catalogue.read',
  'catalogue.write',
  'pricing.read',
  'pricing.write',
  'availability.read',
  'availability.write',
  'orders.read',
  'orders.write',
  'orders.fulfil',
  'customers.read',
  'customers.write',
  'business.review',
  'analytics.read',
  'audit.read',
  'settings.read',
  'settings.write',
  'users.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const SUPPORT_PERMISSIONS: Permission[] = [
  'catalogue.read',
  'pricing.read',
  'availability.read',
  'orders.read',
  'orders.write',
  'orders.fulfil',
  'customers.read',
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...SUPPORT_PERMISSIONS,
  'catalogue.write',
  'pricing.write',
  'availability.write',
  'customers.write',
  'business.review',
  'analytics.read',
  'audit.read',
  'settings.read',
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = [...ADMIN_PERMISSIONS, 'settings.write', 'users.manage'];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  CUSTOMER: [],
  BUSINESS_BUYER: [],
  BUSINESS_ADMIN: [],
  SUPPORT: SUPPORT_PERMISSIONS,
  ADMIN: ADMIN_PERMISSIONS,
  SUPER_ADMIN: SUPER_ADMIN_PERMISSIONS,
};

const STAFF_ROLES: ReadonlySet<Role> = new Set<Role>(['SUPPORT', 'ADMIN', 'SUPER_ADMIN']);

export function isStaffRole(role: string): boolean {
  return STAFF_ROLES.has(role as Role);
}

export function isBusinessRole(role: string): boolean {
  return role === 'BUSINESS_BUYER' || role === 'BUSINESS_ADMIN';
}

export function permissionsForRole(role: string): readonly Permission[] {
  return ROLE_PERMISSIONS[role as Role] ?? [];
}

export function hasPermission(role: string, permission: Permission): boolean {
  const permissions = permissionsForRole(role);
  if (role === 'SUPER_ADMIN') return true;
  return permissions.includes(permission);
}

export function hasAnyPermission(role: string, permissions: readonly Permission[]): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}
