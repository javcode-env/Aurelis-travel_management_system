import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApprovalApiService } from './approval-api.service';
import { ExpenseApiService } from './expense-api.service';
import { FinanceApiService } from './finance-api.service';
import { TravelAmendmentApiService } from './travel-amendment-api.service';

describe('dashboard API services', () => {
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('uses the existing Employee claim and reimbursement endpoints', () => {
    const service = TestBed.inject(ExpenseApiService);
    service.listMyClaims().subscribe();
    service.listMyReimbursements().subscribe();

    const claims = httpTesting.expectOne('/api/v1/expense-claims?page=0&size=20');
    const reimbursements = httpTesting.expectOne('/api/v1/reimbursements/mine?page=0&size=20');
    expect(claims.request.method).toBe('GET');
    expect(reimbursements.request.method).toBe('GET');
    claims.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    reimbursements.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('uses existing Manager and Admin travel approval queue/history endpoints', () => {
    const service = TestBed.inject(ApprovalApiService);
    service.managerQueue().subscribe();
    service.managerHistory().subscribe();
    service.adminQueue().subscribe();
    service.adminHistory().subscribe();

    const paths = [
      '/api/v1/approvals/manager/queue?page=0&size=20',
      '/api/v1/approvals/manager/history?page=0&size=20',
      '/api/v1/approvals/admin/queue?page=0&size=20',
      '/api/v1/approvals/admin/history?page=0&size=20',
    ];
    for (const path of paths) {
      const request = httpTesting.expectOne(path);
      expect(request.request.method).toBe('GET');
      request.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    }
  });

  it('uses the scoped travel detail and exact decision request contracts', () => {
    const service = TestBed.inject(ApprovalApiService);
    const decision = { status: 'REJECT' as const, decisionComment: 'Budget needs correction' };
    service.managerDetails(13).subscribe();
    service.managerDecision(13, decision).subscribe();
    service.adminDetails(13).subscribe();
    service.adminDecision(13, decision).subscribe();

    const detail = httpTesting.expectOne('/api/v1/approvals/manager/requests/13');
    expect(detail.request.method).toBe('GET');
    detail.flush({});
    const manager = httpTesting.expectOne('/api/v1/approvals/manager/requests/13/decision');
    expect(manager.request.method).toBe('POST');
    expect(manager.request.body).toEqual(decision);
    manager.flush({});
    const adminDetail = httpTesting.expectOne('/api/v1/approvals/admin/requests/13');
    expect(adminDetail.request.method).toBe('GET');
    adminDetail.flush({ request: {}, managerDecision: {}, policyEvaluation: null });
    const admin = httpTesting.expectOne('/api/v1/approvals/admin/requests/13/decision');
    expect(admin.request.method).toBe('POST');
    expect(admin.request.body).toEqual(decision);
    admin.flush({});
  });

  it('uses the current Finance read endpoints', () => {
    const service = TestBed.inject(FinanceApiService);
    service.reviewQueue().subscribe();
    service.decisionHistory().subscribe();
    service.reimbursements().subscribe();

    const paths = [
      '/api/v1/finance/expense-claims?page=0&size=20',
      '/api/v1/finance/expense-decisions?page=0&size=20',
      '/api/v1/finance/reimbursements?page=0&size=20',
    ];
    for (const path of paths) {
      const request = httpTesting.expectOne(path);
      expect(request.request.method).toBe('GET');
      request.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    }
  });

  it('uses only the existing Manager and Admin amendment queue reads', () => {
    const service = TestBed.inject(TravelAmendmentApiService);
    service.managerQueue().subscribe();
    service.adminQueue().subscribe();

    const manager = httpTesting.expectOne('/api/v1/approvals/manager/amendments/queue');
    const admin = httpTesting.expectOne('/api/v1/approvals/admin/amendments/queue');
    expect(manager.request.method).toBe('GET');
    expect(admin.request.method).toBe('GET');
    manager.flush({ items: [] });
    admin.flush({ items: [] });
  });

  it('posts Manager and Admin amendment decisions to the stage-specific routes', () => {
    const service = TestBed.inject(TravelAmendmentApiService);
    const decision = { decision: 'APPROVE' as const, reason: 'Reviewed proposal' };
    service.managerDecision(27, decision).subscribe();
    service.adminDecision(27, decision).subscribe();

    const manager = httpTesting.expectOne('/api/v1/approvals/manager/amendments/27/decision');
    expect(manager.request.method).toBe('POST');
    expect(manager.request.body).toEqual(decision);
    manager.flush({});
    const admin = httpTesting.expectOne('/api/v1/approvals/admin/amendments/27/decision');
    expect(admin.request.method).toBe('POST');
    expect(admin.request.body).toEqual(decision);
    admin.flush({});
  });
});
