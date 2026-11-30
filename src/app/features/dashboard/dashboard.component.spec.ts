import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { AuditApiService } from '../../core/services/audit-api.service';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { FinanceApiService } from '../../core/services/finance-api.service';
import { PolicyApiService } from '../../core/services/policy-api.service';
import { ReportingApiService } from '../../core/services/reporting-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { UserRole } from '../../shared/models/role.model';
import { DashboardComponent } from './dashboard.component';

const page = (items: readonly unknown[] = []) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
});

describe('DashboardComponent role integrations', () => {
  let roles: ReturnType<typeof signal<UserRole[]>>;
  let approvals: {
    managerQueue: ReturnType<typeof vi.fn>;
    managerHistory: ReturnType<typeof vi.fn>;
    adminQueue: ReturnType<typeof vi.fn>;
    adminHistory: ReturnType<typeof vi.fn>;
  };
  let finance: {
    reviewQueue: ReturnType<typeof vi.fn>;
    decisionHistory: ReturnType<typeof vi.fn>;
    reimbursements: ReturnType<typeof vi.fn>;
  };
  let expenses: {
    listMyClaims: ReturnType<typeof vi.fn>;
    listMyReimbursements: ReturnType<typeof vi.fn>;
  };
  let amendments: { managerQueue: ReturnType<typeof vi.fn>; adminQueue: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    roles = signal<UserRole[]>(['EMPLOYEE']);
    approvals = {
      managerQueue: vi.fn(() => of(page())),
      managerHistory: vi.fn(() => of(page())),
      adminQueue: vi.fn(() => of(page())),
      adminHistory: vi.fn(() => of(page())),
    };
    finance = {
      reviewQueue: vi.fn(() => of(page())),
      decisionHistory: vi.fn(() => of(page())),
      reimbursements: vi.fn(() => of(page())),
    };
    expenses = {
      listMyClaims: vi.fn(() => of(page())),
      listMyReimbursements: vi.fn(() => of(page())),
    };
    amendments = {
      managerQueue: vi.fn(() => of({ items: [] })),
      adminQueue: vi.fn(() => of({ items: [] })),
    };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthFacadeService,
          useValue: {
            roleHints: roles,
            currentUser: signal({
              id: 1,
              email: 'user@example.test',
              displayName: 'Test User',
              departmentId: 5,
              managerUserId: null,
              active: true,
              createdAt: '',
              updatedAt: '',
            }),
            loadProfile: () =>
              of({
                id: 1,
                email: 'user@example.test',
                displayName: 'Test User',
                departmentId: 5,
                managerUserId: null,
                active: true,
                createdAt: '',
                updatedAt: '',
              }),
          },
        },
        { provide: ApprovalApiService, useValue: approvals },
        { provide: TravelAmendmentApiService, useValue: amendments },
        { provide: ExpenseApiService, useValue: expenses },
        { provide: FinanceApiService, useValue: finance },
        {
          provide: ReportingApiService,
          useValue: {
            travelReport: () =>
              of({
                fromDate: '',
                toDate: '',
                totalRequests: 0,
                totalEstimatedBudget: 0,
                currency: 'INR',
                requests: [],
              }),
            expenseReport: () =>
              of({
                fromDate: '',
                toDate: '',
                claimCount: 0,
                entryCount: 0,
                totalExpenses: 0,
                totalReimbursements: 0,
                currency: 'INR',
              }),
          },
        },
        { provide: AuditApiService, useValue: { actorTimeline: () => of(page()) } },
        { provide: PolicyApiService, useValue: { list: () => of(page()) } },
        { provide: DepartmentApiService, useValue: { list: () => of(page()) } },
        { provide: UserApiService, useValue: { listByDepartment: () => of(page()) } },
      ],
    }).compileComponents();
  });

  function render(role: UserRole): HTMLElement {
    roles.set([role]);
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('loads the employee claim and reimbursement endpoints', () => {
    const element = render('EMPLOYEE');
    expect(expenses.listMyClaims).toHaveBeenCalledOnce();
    expect(expenses.listMyReimbursements).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('My expenses and reimbursements');
    expect(finance.reviewQueue).not.toHaveBeenCalled();
  });

  it('loads only the Manager queue and history endpoints for Manager roles', () => {
    const element = render('MANAGER');
    expect(approvals.managerQueue).toHaveBeenCalledOnce();
    expect(approvals.managerHistory).toHaveBeenCalledOnce();
    expect(amendments.managerQueue).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('Team approvals');
    expect(finance.reviewQueue).not.toHaveBeenCalled();
  });

  it('loads Finance review, history, and reimbursement endpoints', () => {
    const element = render('FINANCE');
    expect(finance.reviewQueue).toHaveBeenCalledOnce();
    expect(finance.decisionHistory).toHaveBeenCalledOnce();
    expect(finance.reimbursements).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('Finance workspace');
    expect(approvals.managerQueue).not.toHaveBeenCalled();
  });

  it('loads Admin queues and supported governance summaries', () => {
    const element = render('ADMIN');
    expect(approvals.adminQueue).toHaveBeenCalledOnce();
    expect(approvals.adminHistory).toHaveBeenCalledOnce();
    expect(amendments.adminQueue).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('Administration overview');
    expect(element.textContent).toContain('Audit scope');
    expect(finance.reviewQueue).not.toHaveBeenCalled();
  });

  it('shows one highest-priority dashboard when JWT hints contain several roles', () => {
    roles.set(['EMPLOYEE', 'MANAGER', 'FINANCE', 'ADMIN']);
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Welcome to the Admin workspace');
    expect(text).not.toContain('Finance workspace');
    expect(finance.reviewQueue).not.toHaveBeenCalled();
    expect(approvals.adminQueue).toHaveBeenCalledOnce();
  });

  it('renders dashboard API failures without hiding actionable navigation', () => {
    roles.set(['FINANCE']);
    finance.reviewQueue.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden' })),
    );
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'You do not have permission',
    );
    expect(element.textContent).toContain('Expense review');
  });

  it('shows a loading state while a dashboard API request is pending', () => {
    roles.set(['FINANCE']);
    finance.reviewQueue.mockReturnValue(new Subject());
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading Finance queue...');
  });
});
