import { navigationForRoles } from './navigation.model';

describe('navigationForRoles', () => {
  it('shows the Employee personal travel and expense hierarchy', () => {
    const items = navigationForRoles(['EMPLOYEE']);
    const labels = items.map((item) => item.label);
    expect(items[0].route).toBe('/app/employee');
    expect(labels).toContain('New Travel Request');
    expect(labels).toContain('My Itineraries');
    expect(labels).toContain('Amendments');
    expect(labels).toContain('My Expenses');
    expect(labels).toContain('Reimbursements');
    expect(labels).not.toContain('Expense Review');
  });

  it('shows complete supported Manager and Finance workflow navigation', () => {
    const manager = navigationForRoles(['MANAGER']);
    const managerLabels = manager.map((item) => item.label);
    expect(manager[0].route).toBe('/app/manager');
    expect(managerLabels).toContain('Team Travel Approvals');
    expect(managerLabels).toContain('Amendment Reviews');
    expect(managerLabels).toContain('Decision History');

    const finance = navigationForRoles(['FINANCE']);
    const financeLabels = finance.map((item) => item.label);
    expect(finance[0].route).toBe('/app/finance');
    expect(financeLabels).toContain('Expense Review');
    expect(financeLabels).toContain('Pending Claims');
    expect(financeLabels).toContain('Reimbursements');
    expect(financeLabels).not.toContain('Travel Approvals');
  });

  it('keeps Admin management and final-stage controls exclusive to Admin', () => {
    const admin = navigationForRoles(['ADMIN']);
    expect(admin.map((item) => item.route)).toContain('/app/admin/overview');
    expect(admin.map((item) => item.route)).toContain('/app/admin/users');
    expect(admin.map((item) => item.route)).toContain('/app/admin/approvals');
    expect(admin.map((item) => item.route)).toContain('/app/admin/amendments');
    expect(admin.map((item) => item.route)).toContain('/app/admin/expenses');
    expect(admin.map((item) => item.route)).toContain('/app/admin/audit');
    for (const role of ['EMPLOYEE', 'MANAGER', 'FINANCE'] as const) {
      expect(navigationForRoles([role]).map((item) => item.route)).not.toContain('/app/admin/users');
      expect(navigationForRoles([role]).map((item) => item.route)).not.toContain('/app/admin/approvals');
    }
  });

  it('applies the landing priority consistently for multiple roles', () => {
    expect(navigationForRoles(['FINANCE', 'MANAGER'])[0].route).toBe('/app/finance');
    expect(navigationForRoles(['MANAGER', 'ADMIN'])[0].route).toBe('/app/admin/overview');
    expect(navigationForRoles(['EMPLOYEE', 'MANAGER'])[0].route).toBe('/app/manager');
    expect(navigationForRoles([])).toEqual([]);
  });
});
