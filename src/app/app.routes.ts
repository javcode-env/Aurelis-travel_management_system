import { Routes } from '@angular/router';
import { authGuard, dashboardLandingGuard, noAuthGuard, roleGuard } from './core/guards/auth.guard';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { AuthLayoutComponent } from './layout/auth-layout/auth-layout.component';
import { DashboardLayoutComponent } from './layout/dashboard-layout/dashboard-layout.component';
import {
  AccessDeniedComponent,
  NotFoundComponent,
} from './shared/components/access-notices.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  { path: 'login', pathMatch: 'full', redirectTo: 'auth/login' },
  {
    path: 'auth',
    component: AuthLayoutComponent,
    canActivateChild: [noAuthGuard],
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'app',
    component: DashboardLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'unauthorized',
        title: 'Access unavailable — Aurelis Travel',
        component: AccessDeniedComponent,
      },
      {
        path: 'dashboard',
        title: 'Dashboard — Aurelis Travel',
        canActivate: [dashboardLandingGuard],
        children: [
          { path: 'admin', title: 'Admin dashboard — Aurelis Travel', canActivate: [roleGuard(['ADMIN'])], component: DashboardComponent },
          { path: 'finance', title: 'Finance dashboard — Aurelis Travel', canActivate: [roleGuard(['FINANCE'])], component: DashboardComponent },
          { path: 'manager', title: 'Manager dashboard — Aurelis Travel', canActivate: [roleGuard(['MANAGER'])], component: DashboardComponent },
          { path: 'employee', title: 'Employee dashboard — Aurelis Travel', canActivate: [roleGuard(['EMPLOYEE'])], component: DashboardComponent },
        ],
      },
      {
        path: 'manager',
        canActivate: [roleGuard(['MANAGER'])],
        children: [
          { path: '', pathMatch: 'full', title: 'Manager dashboard', loadComponent: () => import('./features/approvals/manager-dashboard.component').then((m) => m.ManagerDashboardComponent) },
          { path: 'approvals', pathMatch: 'full', canActivate: [roleGuard(['MANAGER'])], title: 'Team travel approvals', loadComponent: () => import('./features/approvals/approval-queue.component').then((m) => m.ApprovalQueueComponent), data: { stage: 'MANAGER', kind: 'TRAVEL' } },
          { path: 'approvals/:id', canActivate: [roleGuard(['MANAGER'])], title: 'Team travel decision', loadComponent: () => import('./features/approvals/travel-approval-detail.component').then((m) => m.TravelApprovalDetailComponent), data: { stage: 'MANAGER' } },
          { path: 'history', pathMatch: 'full', canActivate: [roleGuard(['MANAGER'])], title: 'Manager decision history', loadComponent: () => import('./features/approvals/manager-history.component').then((m) => m.ManagerHistoryComponent) },
          { path: 'amendments', pathMatch: 'full', canActivate: [roleGuard(['MANAGER'])], title: 'Manager amendment reviews', loadComponent: () => import('./features/approvals/approval-queue.component').then((m) => m.ApprovalQueueComponent), data: { stage: 'MANAGER', kind: 'AMENDMENT' } },
          { path: 'amendments/:id', canActivate: [roleGuard(['MANAGER'])], title: 'Manager amendment review', loadComponent: () => import('./features/approvals/amendment-approval-detail.component').then((m) => m.AmendmentApprovalDetailComponent) },
        ],
      },
      {
        path: 'finance',
        canActivate: [roleGuard(['FINANCE'])],
        children: [
          { path: '', pathMatch: 'full', title: 'Finance dashboard', loadComponent: () => import('./features/expenses/finance/finance-dashboard.component').then((m) => m.FinanceDashboardComponent) },
          { path: 'claims', pathMatch: 'full', canActivate: [roleGuard(['FINANCE'])], title: 'Expense review', loadComponent: () => import('./features/expenses/finance/finance-expense-claims.component').then((m) => m.FinanceExpenseClaimsComponent) },
          { path: 'claims/:id', canActivate: [roleGuard(['FINANCE'])], title: 'Expense claim review', loadComponent: () => import('./features/expenses/finance/finance-expense-review.component').then((m) => m.FinanceExpenseReviewComponent) },
          { path: 'history', pathMatch: 'full', canActivate: [roleGuard(['FINANCE'])], title: 'Finance decision history', loadComponent: () => import('./features/expenses/finance/finance-expense-history.component').then((m) => m.FinanceExpenseHistoryComponent) },
          { path: 'reimbursements', pathMatch: 'full', canActivate: [roleGuard(['FINANCE'])], title: 'Finance reimbursements', loadComponent: () => import('./features/expenses/reimbursements.component').then((m) => m.ReimbursementsComponent) },
        ],
      },
      {
        path: 'employee',
        canActivate: [roleGuard(['EMPLOYEE'])],
        children: [
          { path: '', pathMatch: 'full', title: 'Employee dashboard', loadComponent: () => import('./features/travel-requests/employee-dashboard.component').then((m) => m.EmployeeDashboardComponent) },
          { path: 'travel-requests', pathMatch: 'full', canActivate: [roleGuard(['EMPLOYEE'])], title: 'My travel requests', loadComponent: () => import('./features/travel-requests/travel-requests.component').then((m) => m.TravelRequestsComponent) },
          { path: 'travel-requests/new', canActivate: [roleGuard(['EMPLOYEE'])], title: 'New travel request', loadComponent: () => import('./features/travel-requests/travel-request-create.component').then((m) => m.TravelRequestCreateComponent) },
          { path: 'travel-requests/:id', canActivate: [roleGuard(['EMPLOYEE'])], title: 'Travel request details', loadComponent: () => import('./features/travel-requests/travel-request-detail.component').then((m) => m.TravelRequestDetailComponent) },
          { path: 'itinerary', pathMatch: 'full', canActivate: [roleGuard(['EMPLOYEE'])], title: 'My itineraries', loadComponent: () => import('./features/travel-requests/employee-itinerary-index.component').then((m) => m.EmployeeItineraryIndexComponent) },
          { path: 'amendments', pathMatch: 'full', canActivate: [roleGuard(['EMPLOYEE'])], title: 'My travel amendments', loadComponent: () => import('./features/travel-requests/employee-amendments-index.component').then((m) => m.EmployeeAmendmentsIndexComponent) },
          { path: 'expenses', pathMatch: 'full', canActivate: [roleGuard(['EMPLOYEE'])], title: 'My expense claims', loadComponent: () => import('./features/expenses/expense-claims.component').then((m) => m.ExpenseClaimsComponent) },
          { path: 'expenses/new', canActivate: [roleGuard(['EMPLOYEE'])], title: 'Create expense claim', loadComponent: () => import('./features/expenses/expense-claim-create.component').then((m) => m.ExpenseClaimCreateComponent) },
          { path: 'expenses/:id', canActivate: [roleGuard(['EMPLOYEE'])], title: 'Expense claim details', loadComponent: () => import('./features/expenses/expense-claim-detail.component').then((m) => m.ExpenseClaimDetailComponent) },
          { path: 'reimbursements', pathMatch: 'full', canActivate: [roleGuard(['EMPLOYEE'])], title: 'My reimbursements', loadComponent: () => import('./features/expenses/reimbursements.component').then((m) => m.ReimbursementsComponent) },
        ],
      },
      {
        path: 'profile',
        title: 'My Profile — Aurelis Travel',
        loadComponent: () =>
          import('./features/profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'expense-review',
        pathMatch: 'full',
        canActivate: [roleGuard(['FINANCE'])],
        title: 'Expense review queue - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/finance/finance-expense-claims.component').then(
            (m) => m.FinanceExpenseClaimsComponent,
          ),
      },
      {
        path: 'expense-review/:id',
        canActivate: [roleGuard(['FINANCE'])],
        title: 'Finance expense review - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/finance/finance-expense-review.component').then(
            (m) => m.FinanceExpenseReviewComponent,
          ),
      },
      {
        path: 'finance-history',
        canActivate: [roleGuard(['FINANCE'])],
        title: 'Finance expense history - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/finance/finance-expense-history.component').then(
            (m) => m.FinanceExpenseHistoryComponent,
          ),
      },
      {
        path: 'reimbursements',
        canActivate: [roleGuard(['EMPLOYEE', 'FINANCE'])],
        title: 'Reimbursements - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/reimbursements.component').then(
            (m) => m.ReimbursementsComponent,
          ),
      },
      {
        path: 'admin-expenses',
        pathMatch: 'full',
        canActivate: [roleGuard(['ADMIN'])],
        title: 'Admin expense oversight - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/admin/admin-expense-lookup.component').then(
            (m) => m.AdminExpenseLookupComponent,
          ),
      },
      {
        path: 'admin-expenses/:id',
        canActivate: [roleGuard(['ADMIN'])],
        title: 'Expense claim oversight - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/admin/admin-expense-detail.component').then(
            (m) => m.AdminExpenseDetailComponent,
          ),
      },
      {
        path: 'admin',
        canActivate: [roleGuard(['ADMIN'])],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          {
            path: 'approvals', pathMatch: 'full', canActivate: [roleGuard(['ADMIN'])],
            title: 'Final travel approvals',
            loadComponent: () => import('./features/approvals/approval-queue.component').then((m) => m.ApprovalQueueComponent),
            data: { stage: 'ADMIN', kind: 'TRAVEL' },
          },
          {
            path: 'approvals/:id', canActivate: [roleGuard(['ADMIN'])],
            title: 'Final travel decision',
            loadComponent: () => import('./features/approvals/travel-approval-detail.component').then((m) => m.TravelApprovalDetailComponent),
            data: { stage: 'ADMIN' },
          },
          {
            path: 'amendments', pathMatch: 'full', canActivate: [roleGuard(['ADMIN'])],
            title: 'Admin amendment approvals',
            loadComponent: () => import('./features/approvals/approval-queue.component').then((m) => m.ApprovalQueueComponent),
            data: { stage: 'ADMIN', kind: 'AMENDMENT' },
          },
          {
            path: 'amendments/:id', canActivate: [roleGuard(['ADMIN'])],
            title: 'Admin amendment decision',
            loadComponent: () => import('./features/approvals/amendment-approval-detail.component').then((m) => m.AmendmentApprovalDetailComponent),
          },
          {
            path: 'expenses', pathMatch: 'full', canActivate: [roleGuard(['ADMIN'])],
            title: 'Expense oversight',
            loadComponent: () => import('./features/expenses/admin/admin-expense-lookup.component').then((m) => m.AdminExpenseLookupComponent),
          },
          {
            path: 'expenses/:id', canActivate: [roleGuard(['ADMIN'])],
            title: 'Expense claim oversight',
            loadComponent: () => import('./features/expenses/admin/admin-expense-detail.component').then((m) => m.AdminExpenseDetailComponent),
          },
          {
            path: 'overview',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Administration overview - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-overview.component').then(
                (m) => m.AdminOverviewComponent,
              ),
          },
          {
            path: 'users',
            pathMatch: 'full',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'User management - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-users.component').then((m) => m.AdminUsersComponent),
          },
          {
            path: 'users/create',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Provision employee - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-user-form.component').then(
                (m) => m.AdminUserFormComponent,
              ),
          },
          {
            path: 'users/:id',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'User details - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-user-form.component').then(
                (m) => m.AdminUserFormComponent,
              ),
          },
          {
            path: 'departments',
            pathMatch: 'full',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Department management - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-departments.component').then(
                (m) => m.AdminDepartmentsComponent,
              ),
          },
          {
            path: 'departments/create',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Create department - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-department-form.component').then(
                (m) => m.AdminDepartmentFormComponent,
              ),
          },
          {
            path: 'departments/:id',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Department details - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-department-form.component').then(
                (m) => m.AdminDepartmentFormComponent,
              ),
          },
          {
            path: 'policies',
            pathMatch: 'full',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Expense policy management - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-policies.component').then(
                (m) => m.AdminPoliciesComponent,
              ),
          },
          {
            path: 'policies/create',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Create expense policy - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-policies.component').then(
                (m) => m.AdminPoliciesComponent,
              ),
          },
          {
            path: 'policies/:id',
            pathMatch: 'full',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Expense policy details - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-policy-detail.component').then(
                (m) => m.AdminPolicyDetailComponent,
              ),
          },
          {
            path: 'policies/:id/versions/new',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'New expense policy version - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-policy-version-editor.component').then(
                (m) => m.AdminPolicyVersionEditorComponent,
              ),
          },
          {
            path: 'policies/:id/versions/:versionId',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Edit expense policy draft - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-policy-version-editor.component').then(
                (m) => m.AdminPolicyVersionEditorComponent,
              ),
          },
          {
            path: 'workflows',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Travel approval workflows - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-workflows.component').then(
                (m) => m.AdminWorkflowsComponent,
              ),
          },
          {
            path: 'audit',
            canActivate: [roleGuard(['ADMIN'])],
            title: 'Audit timeline - Aurelis Travel',
            loadComponent: () =>
              import('./features/admin/admin-audit.component').then((m) => m.AdminAuditComponent),
          },
        ],
      },
      {
        path: 'expenses/new',
        canActivate: [roleGuard(['EMPLOYEE'])],
        title: 'New expense claim - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/expense-claim-create.component').then(
            (m) => m.ExpenseClaimCreateComponent,
          ),
      },
      {
        path: 'expenses/:id',
        canActivate: [roleGuard(['EMPLOYEE'])],
        title: 'Expense claim - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/expense-claim-detail.component').then(
            (m) => m.ExpenseClaimDetailComponent,
          ),
      },
      {
        path: 'expenses',
        pathMatch: 'full',
        canActivate: [roleGuard(['EMPLOYEE'])],
        title: 'My expenses - Aurelis Travel',
        loadComponent: () =>
          import('./features/expenses/expense-claims.component').then(
            (m) => m.ExpenseClaimsComponent,
          ),
      },
      {
        path: 'departments',
        title: 'Departments — Aurelis Travel',
        loadComponent: () =>
          import('./features/departments/departments.component').then(
            (m) => m.DepartmentsComponent,
          ),
      },
      {
        path: 'policies',
        canActivate: [roleGuard(['EMPLOYEE', 'MANAGER', 'ADMIN'])],
        title: 'Travel Policies — Aurelis Travel',
        loadComponent: () =>
          import('./features/policies/policies.component').then((m) => m.PoliciesComponent),
      },
      {
        path: 'travel-requests/new',
        canActivate: [roleGuard(['EMPLOYEE'])],
        title: 'New travel request â€” Aurelis Travel',
        loadComponent: () =>
          import('./features/travel-requests/travel-request-create.component').then(
            (m) => m.TravelRequestCreateComponent,
          ),
      },
      {
        path: 'travel-requests',
        title: 'Travel Requests — Aurelis Travel',
        loadComponent: () =>
          import('./features/travel-requests/travel-requests.component').then(
            (m) => m.TravelRequestsComponent,
          ),
      },
      {
        path: 'travel-requests/:id',
        title: 'Travel Request — Aurelis Travel',
        loadComponent: () =>
          import('./features/travel-requests/travel-request-detail.component').then(
            (m) => m.TravelRequestDetailComponent,
          ),
      },
      {
        path: 'approvals',
        canActivate: [roleGuard(['MANAGER'])],
        title: 'Team approvals — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/approval-queue.component').then(
            (m) => m.ApprovalQueueComponent,
          ),
        data: { stage: 'MANAGER', kind: 'TRAVEL' },
      },
      {
        path: 'approvals/:id',
        canActivate: [roleGuard(['MANAGER'])],
        title: 'Travel approval — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/travel-approval-detail.component').then(
            (m) => m.TravelApprovalDetailComponent,
          ),
        data: { stage: 'MANAGER' },
      },
      {
        path: 'team-history',
        canActivate: [roleGuard(['MANAGER'])],
        title: 'Team decision history - Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/manager-history.component').then(
            (m) => m.ManagerHistoryComponent,
          ),
      },
      {
        path: 'travel-approvals',
        canActivate: [roleGuard(['ADMIN'])],
        title: 'Final travel approvals — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/approval-queue.component').then(
            (m) => m.ApprovalQueueComponent,
          ),
        data: { stage: 'ADMIN', kind: 'TRAVEL' },
      },
      {
        path: 'travel-approvals/:id',
        canActivate: [roleGuard(['ADMIN'])],
        title: 'Final travel decision — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/travel-approval-detail.component').then(
            (m) => m.TravelApprovalDetailComponent,
          ),
        data: { stage: 'ADMIN' },
      },
      {
        path: 'amendment-approvals',
        canActivate: [roleGuard(['MANAGER', 'ADMIN'])],
        title: 'Amendment approvals — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/approval-queue.component').then(
            (m) => m.ApprovalQueueComponent,
          ),
        data: { kind: 'AMENDMENT' },
      },
      {
        path: 'amendment-approvals/:id',
        canActivate: [roleGuard(['MANAGER', 'ADMIN'])],
        title: 'Amendment review — Aurelis Travel',
        loadComponent: () =>
          import('./features/approvals/amendment-approval-detail.component').then(
            (m) => m.AmendmentApprovalDetailComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    component: NotFoundComponent,
  },
];
