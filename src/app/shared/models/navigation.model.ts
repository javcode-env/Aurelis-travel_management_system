import { UserRole } from './role.model';

export interface NavItem {
  readonly label: string;
  readonly route: string;
}

const ROLE_NAVIGATION: Readonly<Record<UserRole, readonly NavItem[]>> = {
  ADMIN: [
    { label: 'Dashboard', route: '/app/admin/overview' },
    { label: 'My Profile', route: '/app/profile' },
    { label: 'User Management', route: '/app/admin/users' },
    { label: 'Departments', route: '/app/admin/departments' },
    { label: 'Expense Policies', route: '/app/admin/policies' },
    { label: 'Travel Policies', route: '/app/policies' },
    { label: 'Workflow Management', route: '/app/admin/workflows' },
    { label: 'Travel Approvals', route: '/app/admin/approvals' },
    { label: 'Amendment Approvals', route: '/app/admin/amendments' },
    { label: 'Expense Oversight', route: '/app/admin/expenses' },
    { label: 'Audit Logs', route: '/app/admin/audit' },
  ],
  MANAGER: [
    { label: 'Dashboard', route: '/app/manager' },
    { label: 'My Profile', route: '/app/profile' },
    { label: 'Travel Policies', route: '/app/policies' },
    { label: 'Team Travel Approvals', route: '/app/manager/approvals' },
    { label: 'Amendment Reviews', route: '/app/manager/amendments' },
    { label: 'Decision History', route: '/app/manager/history' },
  ],
  FINANCE: [
    { label: 'Dashboard', route: '/app/finance' },
    { label: 'My Profile', route: '/app/profile' },
    { label: 'Expense Review', route: '/app/finance/claims' },
    { label: 'Pending Claims', route: '/app/finance/claims' },
    { label: 'Decision History', route: '/app/finance/history' },
    { label: 'Reimbursements', route: '/app/finance/reimbursements' },
  ],
  EMPLOYEE: [
    { label: 'Dashboard', route: '/app/employee' },
    { label: 'My Profile', route: '/app/profile' },
    { label: 'My Travel Requests', route: '/app/employee/travel-requests' },
    { label: 'Travel Policies', route: '/app/policies' },
    { label: 'New Travel Request', route: '/app/employee/travel-requests/new' },
    { label: 'My Itineraries', route: '/app/employee/itinerary' },
    { label: 'Amendments', route: '/app/employee/amendments' },
    { label: 'My Expenses', route: '/app/employee/expenses' },
    { label: 'Reimbursements', route: '/app/employee/reimbursements' },
  ],
};

/** Role priority is Admin, Finance, Manager, then Employee. Keep sidebar and landing aligned. */
export function navigationForRoles(roles: readonly UserRole[]): readonly NavItem[] {
  const role = (['ADMIN', 'FINANCE', 'MANAGER', 'EMPLOYEE'] as const).find((candidate) =>
    roles.includes(candidate),
  );
  return role ? [...ROLE_NAVIGATION[role]] : [];
}
