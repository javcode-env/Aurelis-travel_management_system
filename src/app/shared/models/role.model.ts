export const USER_ROLES = ['EMPLOYEE', 'MANAGER', 'FINANCE', 'ADMIN'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLES.some((role) => role === value);
}
