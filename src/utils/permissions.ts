import { AppUser, UserPermissions, UserRole } from '../types';

/**
 * Permission helpers.
 *
 * The administrative/finance manager assigns seven permissions per account in
 * Settings › Users. These functions turn that configuration into the single source of
 * truth for what a signed-in user may do, so the buttons and tabs match the settings
 * instead of the user's role.
 */

export const ALL_PERMISSIONS: UserPermissions = {
  canRegisterPurchase: true,
  canFinanceComplete: true,
  canManagerApprove: true,
  canCashRequisition: true,
  canMeetingMinutes: true,
  canAccessAnalytics: true,
  canAccessSettings: true,
};

/** Sensible defaults for an account that has no permissions object yet. */
export function defaultPermissionsForRole(role: UserRole): UserPermissions {
  switch (role) {
    case 'MANAGER':
      return {
        canRegisterPurchase: false,
        canFinanceComplete: false,
        canManagerApprove: true,
        canCashRequisition: true,
        canMeetingMinutes: true,
        canAccessAnalytics: true,
        canAccessSettings: false,
      };
    case 'WAREHOUSE':
      return {
        canRegisterPurchase: true,
        canFinanceComplete: false,
        canManagerApprove: false,
        canCashRequisition: false,
        canMeetingMinutes: false,
        canAccessAnalytics: true,
        canAccessSettings: false,
      };
    case 'FINANCE':
    default:
      return {
        canRegisterPurchase: false,
        canFinanceComplete: true,
        canManagerApprove: false,
        canCashRequisition: true,
        canMeetingMinutes: true,
        canAccessAnalytics: true,
        canAccessSettings: false,
      };
  }
}

/**
 * Resolves the effective permissions for a user.
 * The primary administrator account always keeps full access so the factory can never
 * lock itself out of user management.
 */
export function resolvePermissions(user: AppUser | null | undefined): UserPermissions {
  if (!user) return defaultPermissionsForRole('WAREHOUSE');
  if (user.id === 'user-admin') return { ...ALL_PERMISSIONS };
  return { ...defaultPermissionsForRole(user.role), ...(user.permissions || {}) };
}

export function can(user: AppUser | null | undefined, key: keyof UserPermissions): boolean {
  return resolvePermissions(user)[key];
}
