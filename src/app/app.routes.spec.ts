import { Routes } from '@angular/router';
import { routes } from './app.routes';

function routeAt(paths: readonly string[]) {
  let level: Routes = routes;
  let found = undefined as (typeof routes)[number] | undefined;
  for (const path of paths) {
    found = level.find((route) => route.path === path);
    if (!found) return undefined;
    level = found.children ?? [];
  }
  return found;
}

describe('role dashboard route hierarchy', () => {
  it('registers distinct role landing components behind role-specific parent guards', () => {
    const cases = [
      { role: 'ADMIN', path: 'admin' },
      { role: 'MANAGER', path: 'manager' },
      { role: 'FINANCE', path: 'finance' },
      { role: 'EMPLOYEE', path: 'employee' },
    ] as const;

    for (const entry of cases) {
      const route = routeAt(['app', entry.path]);
      expect(route?.canActivate).toBeDefined();
      expect(route?.children?.some((child) => child.path === '')).toBe(true);
    }

    const manager = routeAt(['app', 'manager', '']);
    const finance = routeAt(['app', 'finance', '']);
    const employee = routeAt(['app', 'employee', '']);
    const admin = routeAt(['app', 'admin', 'overview']);
    expect(manager?.loadComponent).toBeDefined();
    expect(finance?.loadComponent).toBeDefined();
    expect(employee?.loadComponent).toBeDefined();
    expect(admin?.loadComponent).toBeDefined();
  });

  it('maps role-prefixed workflow pages and keeps legacy features registered', () => {
    expect(routeAt(['app', 'manager', 'approvals/:id'])).toBeDefined();
    expect(routeAt(['app', 'manager', 'amendments'])).toBeDefined();
    expect(routeAt(['app', 'finance', 'claims/:id'])).toBeDefined();
    expect(routeAt(['app', 'finance', 'reimbursements'])).toBeDefined();
    expect(routeAt(['app', 'employee', 'travel-requests/:id'])).toBeDefined();
    expect(routeAt(['app', 'employee', 'expenses/:id'])).toBeDefined();
    expect(routeAt(['app', 'approvals'])).toBeDefined();
    expect(routeAt(['app', 'expense-review'])).toBeDefined();
    expect(routeAt(['app', 'travel-requests'])).toBeDefined();
  });
});
