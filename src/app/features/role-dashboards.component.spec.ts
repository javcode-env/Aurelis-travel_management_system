import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApprovalApiService } from '../core/services/approval-api.service';
import { AuditApiService } from '../core/services/audit-api.service';
import { ExpenseApiService } from '../core/services/expense-api.service';
import { FinanceApiService } from '../core/services/finance-api.service';
import { TravelAmendmentApiService } from '../core/services/travel-amendment-api.service';
import { TravelRequestApiService } from '../core/services/travel-request-api.service';
import { AuthFacadeService } from './auth/services/auth-facade.service';
import { AdminOverviewComponent } from './admin/admin-overview.component';
import { ManagerDashboardComponent } from './approvals/manager-dashboard.component';
import { FinanceDashboardComponent } from './expenses/finance/finance-dashboard.component';
import { EmployeeDashboardComponent } from './travel-requests/employee-dashboard.component';

const page = { items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 };

describe('dedicated role dashboards', () => {
  const approval = {
    adminQueue: vi.fn(() => of(page)),
    managerQueue: vi.fn(() => of(page)),
    adminHistory: vi.fn(() => of(page)),
    managerHistory: vi.fn(() => of(page)),
  };
  const amendments = {
    managerQueue: vi.fn(() => of({ items: [] })),
  };
  const finance = {
    reviewQueue: vi.fn(() => of(page)),
    decisionHistory: vi.fn(() => of(page)),
    reimbursements: vi.fn(() => of(page)),
  };
  const employee = {
    listMine: vi.fn(() => of(page)),
    listMyClaims: vi.fn(() => of(page)),
    listMyReimbursements: vi.fn(() => of(page)),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminOverviewComponent, ManagerDashboardComponent, FinanceDashboardComponent, EmployeeDashboardComponent],
      providers: [
        provideRouter([]),
        { provide: ApprovalApiService, useValue: approval },
        { provide: AuditApiService, useValue: { actorTimeline: vi.fn(() => of({ items: [] })) } },
        { provide: TravelAmendmentApiService, useValue: amendments },
        { provide: FinanceApiService, useValue: finance },
        { provide: TravelRequestApiService, useValue: employee },
        { provide: ExpenseApiService, useValue: employee },
        { provide: AuthFacadeService, useValue: { currentUser: () => ({ id: 1, displayName: 'Alex Employee' }), loadProfile: vi.fn(() => of({ id: 1 })) } },
      ],
    }).compileComponents();
  });

  it('renders an Admin command center and reads the final-stage approval queue', () => {
    const fixture = TestBed.createComponent(AdminOverviewComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Management workspace');
    expect(text).toContain('Workflow management');
    expect(text).toContain('Audit logs');
    expect(text).toContain('0');
    expect(approval.adminQueue).toHaveBeenCalledOnce();
  });

  it('renders Manager approvals, amendments, and decision history from Manager APIs', () => {
    const fixture = TestBed.createComponent(ManagerDashboardComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Team travel approvals');
    expect(text).toContain('Amendment reviews');
    expect(text).toContain('Recent decisions');
    expect(text).toContain('Your queue is clear');
    expect(approval.managerQueue).toHaveBeenCalledOnce();
    expect(approval.managerHistory).toHaveBeenCalledOnce();
    expect(amendments.managerQueue).toHaveBeenCalledOnce();
  });

  it('renders Finance claims and reimbursement operations from Finance APIs', () => {
    const fixture = TestBed.createComponent(FinanceDashboardComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Expense control center');
    expect(text).toContain('Claims in the queue');
    expect(text).toContain('Recent reimbursements');
    expect(text).toContain('Review queue is clear');
    expect(finance.reviewQueue).toHaveBeenCalledOnce();
    expect(finance.decisionHistory).toHaveBeenCalledOnce();
    expect(finance.reimbursements).toHaveBeenCalledOnce();
  });

  it('renders Employee travel, itinerary, expenses, and reimbursement sections', () => {
    const fixture = TestBed.createComponent(EmployeeDashboardComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('My travel requests');
    expect(text).toContain('Itineraries');
    expect(text).toContain('My expenses');
    expect(text).toContain('Reimbursements');
    expect(text).toContain('Your next trip starts here');
    expect(employee.listMine).toHaveBeenCalledOnce();
    expect(employee.listMyClaims).toHaveBeenCalledOnce();
    expect(employee.listMyReimbursements).toHaveBeenCalledOnce();
  });

  it('surfaces API errors in each role dashboard without substituting sample data', () => {
    approval.adminQueue.mockReturnValue(throwError(() => new Error('admin offline')));
    approval.managerQueue.mockReturnValue(throwError(() => new Error('manager offline')));
    finance.reviewQueue.mockReturnValue(throwError(() => new Error('finance offline')));
    employee.listMine.mockReturnValue(throwError(() => new Error('employee offline')));

    const adminFixture = TestBed.createComponent(AdminOverviewComponent);
    adminFixture.detectChanges();
    expect((adminFixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Unable to load the Admin travel queue');

    const managerFixture = TestBed.createComponent(ManagerDashboardComponent);
    managerFixture.detectChanges();
    expect((managerFixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Unable to load assigned team requests');

    const financeFixture = TestBed.createComponent(FinanceDashboardComponent);
    financeFixture.detectChanges();
    expect((financeFixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Unable to load pending expense claims');

    const employeeFixture = TestBed.createComponent(EmployeeDashboardComponent);
    employeeFixture.detectChanges();
    expect((employeeFixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Unable to load your travel requests');
  });
});
