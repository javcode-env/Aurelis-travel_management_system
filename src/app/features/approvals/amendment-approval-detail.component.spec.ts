import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { TravelAmendmentResponse, TravelItineraryVersionResponse } from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { AmendmentApprovalDetailComponent } from './amendment-approval-detail.component';

const original = {
  destination: 'Delhi', purpose: 'Site visit', startDate: '2026-12-01', endDate: '2026-12-03', tripTimezone: 'Asia/Kolkata',
  estimatedBudget: 12000, currency: 'INR', travelClass: 'ECONOMY' as const,
  segments: [{ mode: 'FLIGHT' as const, origin: 'Bengaluru', destination: 'Delhi', departureUtc: '2026-12-01T08:00:00', arrivalUtc: '2026-12-01T10:00:00', bookingReference: null }], stays: [],
};
const proposed = { ...original, destination: 'Mumbai', estimatedBudget: 15000 };
const amendment: TravelAmendmentResponse = {
  id: 72, travelRequestId: 31, createdById: 8, status: 'PENDING_MANAGER_APPROVAL', reason: 'Meeting moved to Mumbai', baseRequestVersion: 1,
  proposedItinerary: proposed, createdAt: '2026-11-24T10:00:00', updatedAt: '2026-11-25T10:00:00', submittedAt: '2026-11-25T10:00:00', decisions: [],
};
const parentRequest: TravelRequestResponse = {
  id: 31, employeeId: 8, departmentSnapshotId: 4, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations',
  destination: 'Delhi', purpose: 'Site visit', startDate: '2026-12-01', endDate: '2026-12-03', tripTimezone: 'Asia/Kolkata',
  estimatedBudget: 12000, currency: 'INR', travelClass: 'ECONOMY', status: 'APPROVED', currentStage: null,
  submittedAt: '2026-11-20T10:00:00', createdAt: '2026-11-19T10:00:00', updatedAt: '2026-11-21T10:00:00',
};
const user = { id: 90, email: 'admin@example.test', displayName: 'Administrator', departmentId: 4, managerUserId: null, active: true, createdAt: '', updatedAt: '' };
const baseVersion: TravelItineraryVersionResponse = { id: 1, travelRequestId: 31, revision: 1, amendmentId: null, snapshot: original, createdById: 8, createdAt: '2026-11-19T10:00:00' };

describe('AmendmentApprovalDetailComponent', () => {
  function setup(stage: 'MANAGER' | 'ADMIN', item = amendment, overrides: Record<string, unknown> = {}) {
    const amendmentApi = {
      getById: vi.fn(() => of(item)),
      managerDecision: vi.fn(() => of({ ...item, status: 'PENDING_ADMIN_APPROVAL', decisions: [{ stage: 'MANAGER', decision: 'APPROVED', actorId: 4, reason: null, decidedAt: '2026-11-26T11:00:00' }] })),
      adminDecision: vi.fn(() => of({ ...item, status: 'REJECTED' })),
      listItineraryVersions: vi.fn(() => of([baseVersion])),
      ...overrides,
    };
    const approvalApi = {
      managerDetails: vi.fn(() => of(parentRequest)),
      adminDetails: vi.fn(() => of({ request: parentRequest, managerDecision: { id: 1, travelRequestId: 31, stepOrder: 1, stage: 'MANAGER', assignedUserId: 4, assignedRoleId: null, status: 'APPROVED', version: 2, decisionActorId: 4, decisionAt: '2026-11-20T12:00:00', decisionComment: 'Recommended', justification: null }, policyEvaluation: null })),
    };
    const currentUser = stage === 'ADMIN' ? user : { ...user, id: 4 };
    TestBed.configureTestingModule({
      imports: [AmendmentApprovalDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: {}, paramMap: { get: () => '72' } } } },
        { provide: TravelAmendmentApiService, useValue: amendmentApi },
        { provide: ApprovalApiService, useValue: approvalApi },
        { provide: UserApiService, useValue: { getById: vi.fn(() => of(user)) } },
        { provide: AuthFacadeService, useValue: { roleHints: () => [stage], currentUser: () => currentUser, loadProfile: vi.fn(() => of(currentUser)) } },
      ],
    });
    const fixture = TestBed.createComponent(AmendmentApprovalDetailComponent);
    fixture.detectChanges();
    return { fixture, amendmentApi, approvalApi };
  }

  it('shows the proposal and records Manager recommendation without applying it', () => {
    const response = new Subject<TravelAmendmentResponse>();
    const { fixture, amendmentApi, approvalApi } = setup('MANAGER', amendment, { managerDecision: vi.fn(() => response) });
    expect(amendmentApi.getById).toHaveBeenCalledWith(72);
    expect(approvalApi.managerDetails).toHaveBeenCalledWith(31);
    expect(amendmentApi.listItineraryVersions).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Original effective itinerary');
    expect(fixture.nativeElement.textContent).toContain('itinerary-version reads to employees and Admins, not Managers');
    expect(fixture.nativeElement.textContent).toContain('Mumbai');

    (fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(amendmentApi.managerDecision).toHaveBeenCalledWith(72, { decision: 'APPROVE', reason: null });
    expect((fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement).disabled).toBe(true);
    response.next({ ...amendment, status: 'PENDING_ADMIN_APPROVAL', decisions: [{ stage: 'MANAGER', decision: 'APPROVED', actorId: 4, reason: null, decidedAt: '2026-11-26T11:00:00' }] });
    response.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('advances to Admin final review');
    expect(fixture.nativeElement.textContent).toContain('effective itinerary is unchanged');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
  });

  it('compares Admin-visible original and proposed snapshots and preserves original on rejection', () => {
    const rejected = { ...amendment, status: 'REJECTED' };
    const { fixture, amendmentApi, approvalApi } = setup('ADMIN', {
      ...amendment,
      status: 'PENDING_ADMIN_APPROVAL',
      decisions: [{ stage: 'MANAGER', decision: 'APPROVED', actorId: 4, reason: 'Schedule change is reasonable', decidedAt: '2026-11-26T09:00:00' }],
    }, { adminDecision: vi.fn(() => of(rejected)) });
    expect(approvalApi.adminDetails).toHaveBeenCalledWith(31);
    expect(amendmentApi.listItineraryVersions).toHaveBeenCalledWith(31);
    expect(fixture.nativeElement.textContent).toContain('Employee #8');
    expect(fixture.nativeElement.textContent).toContain('Schedule change is reasonable');
    expect(fixture.nativeElement.textContent).toContain('Destination: Delhi → Mumbai');

    const textarea = fixture.nativeElement.querySelector('app-approval-decision-form textarea') as HTMLTextAreaElement;
    textarea.value = 'Keep the current trip';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--ghost') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(amendmentApi.adminDecision).toHaveBeenCalledWith(72, { decision: 'REJECT', reason: 'Keep the current trip' });
    expect(fixture.nativeElement.textContent).toContain('original effective itinerary remains in effect');
    expect(fixture.nativeElement.textContent).toContain('Delhi');
  });

  it('blocks Admin amendment action unless Manager recommendation exists', () => {
    const { fixture, amendmentApi } = setup('ADMIN', { ...amendment, status: 'PENDING_ADMIN_APPROVAL', decisions: [] });
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
    expect(amendmentApi.adminDecision).not.toHaveBeenCalled();
  });

  it('applies an amendment only after Admin final approval', () => {
    const pendingAdmin = { ...amendment, status: 'PENDING_ADMIN_APPROVAL', decisions: [{ stage: 'MANAGER', decision: 'APPROVED', actorId: 4, reason: 'Recommended', decidedAt: '2026-11-26T09:00:00' }] };
    const approved = { ...pendingAdmin, status: 'APPROVED' };
    const { fixture, amendmentApi } = setup('ADMIN', pendingAdmin, { adminDecision: vi.fn(() => of(approved)) });
    (fixture.nativeElement.querySelector('app-approval-decision-form button.aurelis-btn--primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(amendmentApi.adminDecision).toHaveBeenCalledWith(72, { decision: 'APPROVE', reason: null });
    expect(fixture.nativeElement.textContent).toContain('applied the proposed itinerary');
  });

  it('does not let a Manager decide their own amendment', () => {
    const ownAmendment = { ...amendment, createdById: 4 };
    const { fixture, amendmentApi } = setup('MANAGER', ownAmendment);
    expect(fixture.nativeElement.textContent).toContain('You cannot decide your own amendment');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
    expect(amendmentApi.managerDecision).not.toHaveBeenCalled();
  });

  it('handles a forbidden amendment read without rendering decision controls', () => {
    const { fixture } = setup('MANAGER', amendment, {
      getById: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Outside assigned team' } }))),
    });
    expect(fixture.nativeElement.textContent).toContain('do not have permission');
    expect(fixture.nativeElement.querySelector('app-approval-decision-form')).toBeNull();
  });
});
