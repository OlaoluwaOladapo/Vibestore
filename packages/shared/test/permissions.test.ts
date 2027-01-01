import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  hasAnyPermission,
  hasPermission,
  isBusinessRole,
  isStaffRole,
  permissionsForRole,
} from '../src/permissions';

describe('permissions', () => {
  it('gives customers and business accounts no staff permissions', () => {
    expect(permissionsForRole('CUSTOMER')).toEqual([]);
    expect(permissionsForRole('BUSINESS_BUYER')).toEqual([]);
    expect(permissionsForRole('BUSINESS_ADMIN')).toEqual([]);
    expect(permissionsForRole('UNKNOWN_ROLE')).toEqual([]);
    expect(hasPermission('CUSTOMER', 'catalogue.read')).toBe(false);
    expect(hasPermission('BUSINESS_ADMIN', 'orders.read')).toBe(false);
  });

  it('gives support read/order handling permissions only', () => {
    expect(hasPermission('SUPPORT', 'orders.read')).toBe(true);
    expect(hasPermission('SUPPORT', 'orders.write')).toBe(true);
    expect(hasPermission('SUPPORT', 'orders.fulfil')).toBe(true);
    expect(hasPermission('SUPPORT', 'customers.read')).toBe(true);
    expect(hasPermission('SUPPORT', 'catalogue.write')).toBe(false);
    expect(hasPermission('SUPPORT', 'pricing.write')).toBe(false);
    expect(hasPermission('SUPPORT', 'customers.write')).toBe(false);
    expect(hasPermission('SUPPORT', 'settings.read')).toBe(false);
    expect(hasPermission('SUPPORT', 'settings.write')).toBe(false);
    expect(hasPermission('SUPPORT', 'users.manage')).toBe(false);
  });

  it('grants admins catalogue, pricing, business review and settings read but not sensitive writes', () => {
    for (const permission of ['catalogue.write', 'pricing.write', 'availability.write', 'customers.write', 'business.review', 'analytics.read', 'audit.read', 'settings.read'] as const) {
      expect(hasPermission('ADMIN', permission)).toBe(true);
    }
    expect(hasPermission('ADMIN', 'settings.write')).toBe(false);
    expect(hasPermission('ADMIN', 'users.manage')).toBe(false);
  });

  it('gives super admins every permission', () => {
    expect([...permissionsForRole('SUPER_ADMIN')].sort()).toEqual([...PERMISSIONS].sort());
    for (const permission of PERMISSIONS) {
      expect(hasPermission('SUPER_ADMIN', permission)).toBe(true);
    }
    expect(hasAnyPermission('SUPER_ADMIN', ['users.manage'])).toBe(true);
  });

  it('every role in ROLES is defined in the permission map', () => {
    for (const role of ROLES) {
      expect(Array.isArray(permissionsForRole(role))).toBe(true);
    }
  });

  it('checks any-of permissions', () => {
    expect(hasAnyPermission('SUPPORT', ['settings.write', 'orders.read'])).toBe(true);
    expect(hasAnyPermission('SUPPORT', ['settings.write', 'users.manage'])).toBe(false);
    expect(hasAnyPermission('CUSTOMER', [])).toBe(false);
    expect(hasAnyPermission('NOPE', ['catalogue.read'])).toBe(false);
  });

  it('classifies staff and business roles', () => {
    expect(isStaffRole('SUPPORT')).toBe(true);
    expect(isStaffRole('ADMIN')).toBe(true);
    expect(isStaffRole('SUPER_ADMIN')).toBe(true);
    expect(isStaffRole('CUSTOMER')).toBe(false);
    expect(isStaffRole('BUSINESS_ADMIN')).toBe(false);
    expect(isStaffRole('ghost')).toBe(false);
    expect(isBusinessRole('BUSINESS_ADMIN')).toBe(true);
    expect(isBusinessRole('BUSINESS_BUYER')).toBe(true);
    expect(isBusinessRole('CUSTOMER')).toBe(false);
    expect(isBusinessRole('ADMIN')).toBe(false);
  });
});
