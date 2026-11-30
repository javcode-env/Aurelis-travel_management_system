import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { ApprovalStepResponse } from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { TravelApprovalDetailComponent } from './travel-approval-detail.component';

const travel = {
  id: 31, employeeId: 8, departmentSnapshotId: 4, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations',
  destination: 'Chennai', purpose: 'Customer visit', startDate: '2026-12-02', endDate: '2026-12-04', tripTimezone: 'Asia/Kolkata',
  estimatedBudget: 18000, currency: 'INR', travelClass: 'ECONOMY' as const, status: 'SUBMITTED', currentStage: 'MANAGER',
  submittedAt: '2026-11-25T10:00:00', createdAt: '2026-11-24T10:00:00', updatedAt: '2026-11-25T10:00:00',
} satisfies TravelRequestResponse;

const managerStep: ApprovalStepResponse = {
  id: 51, travelRequestId: 31, stepOrder: 1, stage: 'MANAGER', assignedUserId: 4, assignedRoleId: null,
  status: 'APPROVED', version: 2, decisionActorId: 4, decisionAt: '2026-11-26T11:00:00', decisionComment: 'Reviewed', justification: null,
};

describe('TravelApprovalDetailComponent', () => {
  function setup(stage: 'MANAGER' | 'ADMIN', request = travel, managerStatus = 'APPROVED', overrides: Record<string, unknown> = {}) {
    const approvalApi = {
      managerDetails: vi.fn(() => of(request)), managerDecision: vi.fn(() => of(managerStep)),
      adminDetails: vi.fn(() => of({ request, managerDecision: { ...managerStep, status: managerStatus }, policyEvaluation: null })),
      adminDecision: vi.fn(() => of({ ...managerStep, stage: 'ADMIN' })),
      ...overrides,
    };
    const amendmentApi = { listItineraryVersions: vi.fn(() => of([])) };
    const currentUser = { id: 90, email: 'reviewer@example.test', displayName: 'Reviewer', departmentId: 4, managerUserId: null, active: true, createdAt: '', updatedAt: '' };
    TestBed.configureTestingModule({
      imports: [TravelApprovalDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { stage }, paramMap: { get: () => '31' } } } },
        { provide: ApprovalApiService, useValue: approvalApi },
        { provide: TravelAmendmentApiService, useValue: amendmentApi },
        { provide: UserApiService, useValue: { getById: vi.fn(() => of(currentUser)) } },
        { provide: AuthFacadeService, useValue: { currentUser: () => currentUser, loadProfile: vi.fn(() => of(currentUser)) } },
      ],
    });
    const fixture = TestBed.createComponent(TravelApprovalDetailComponent);
    fixture.detectChanges();
    return { fixture, approvalApi, amendmentApi };
  }

  it('loads assigned Manager details and presents destination, purpose, dates and budget', () => {
    const { fixture, approvalApi } = setup('MANAGER');
    expect(approvalApi.managerDetails).toHaveBeenCalledWith(31);
    expect(fixture.nativeElement.textContent).toContain('Chennai');
    expect(fixture.nativeElement.textContent).toContain('Customer visit');
    expect(fixture.nativeElement.textContent).toContain('Estimated budget');
    expect(fixture.nativeElement.textContent).toContain('owner only');
  });

  it('posts the exact Manager decision and prevents a duplicate click while pending and after success', () => {
    const response = new Subject<ApprovalStepResponse>();
    const { fixture, approvalApi } = setup('MANAGER', travel, 'APPROVED', {
      managerDecision: vi.fn(() => response),
    });
    const approve = fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement;
    approve.click();
    fixture.detectChanges();
    expect(approvalApi.managerDecision).toHaveBeenCalledTimes(1);
    expect(approvalApi.managerDecision).toHaveBeenCalledWith(31, { status: 'APPROVE', decisionComment: null });
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement).disabled).toBe(true);
    response.next(managerStep);
    response.complete();
    fixture.detectChanges();
    expect(approvalApi.managerDecision).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Manager approval recorded');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
  });

  it('posts a Manager rejection only after collecting a reason', () => {
    const { fixture, approvalApi } = setup('MANAGER');
    const textarea = fixture.nativeElement.querySelector('app-approval-decision-form textarea') as HTMLTextAreaElement;
    textarea.value = 'Trip purpose is unclear';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--ghost') as HTMLButtonElement).click();
    expect(approvalApi.managerDecision).toHaveBeenCalledWith(31, { status: 'REJECT', decisionComment: 'Trip purpose is unclear' });
  });

  it('does not permit a Manager to decide their own request', () => {
    const ownTravel = { ...travel, employeeId: 90 };
    const { fixture, approvalApi } = setup('MANAGER', ownTravel);
    expect(fixture.nativeElement.textContent).toContain('You cannot approve your own travel request');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
    expect(approvalApi.managerDecision).not.toHaveBeenCalled();
  });

  it('shows the backend 401 message on a scoped request lookup', () => {
    const unauthorized = setup('MANAGER', travel, 'APPROVED', {
      managerDetails: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 401, error: { message: 'Authentication required' } }))),
    });
    expect(unauthorized.fixture.nativeElement.textContent).toContain('Authentication required');
  });

  it('shows a 403 assigned-team scope error without exposing request details', () => {
    const forbidden = setup('MANAGER', travel, 'APPROVED', {
      managerDetails: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Not assigned' } }))),
    });
    expect(forbidden.fixture.nativeElement.textContent).toContain('do not have permission');
    expect(forbidden.fixture.nativeElement.textContent).not.toContain('Customer visit');
  });

  it('keeps the Admin final action hidden if the Manager step is not approved', () => {
    const adminTravel = { ...travel, status: 'PENDING_ADMIN_APPROVAL', currentStage: 'ADMIN' };
    const { fixture, approvalApi, amendmentApi } = setup('ADMIN', adminTravel, 'REJECTED');
    expect(approvalApi.adminDetails).toHaveBeenCalledWith(31);
    expect(amendmentApi.listItineraryVersions).toHaveBeenCalledWith(31);
    expect(fixture.nativeElement.textContent).toContain('Manager recommendation');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
    expect(approvalApi.adminDecision).not.toHaveBeenCalled();
  });

  it('allows Admin final approval after the detail API confirms Manager approval', () => {
    const adminTravel = { ...travel, status: 'PENDING_ADMIN_APPROVAL', currentStage: 'ADMIN' };
    const policy = { id: 1, travelRequestId: 31, policyId: 3, policyRevision: 2, policyName: 'Operations travel', budgetLimit: 25000, allowedClassesCsv: 'ECONOMY', evaluatedAt: '2026-11-25T09:00:00', violations: [] };
    const { fixture, approvalApi } = setup('ADMIN', adminTravel, 'APPROVED', {
      adminDetails: vi.fn(() => of({ request: adminTravel, managerDecision: managerStep, policyEvaluation: policy })),
    });
    expect(fixture.nativeElement.textContent).toContain('Operations travel');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).not.toBeNull();
    (fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement).click();
    expect(approvalApi.adminDecision).toHaveBeenCalledWith(31, { status: 'APPROVE', decisionComment: null });
  });
});
