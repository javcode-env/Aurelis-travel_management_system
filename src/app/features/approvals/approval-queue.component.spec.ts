import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { ApprovalQueueComponent } from './approval-queue.component';

const request = {
  id: 21, employeeId: 8, departmentSnapshotId: 4, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations',
  destination: 'Chennai', purpose: 'Customer visit', startDate: '2026-12-02', endDate: '2026-12-04', tripTimezone: 'Asia/Kolkata',
  estimatedBudget: 18000, currency: 'INR', travelClass: 'ECONOMY' as const, status: 'SUBMITTED', currentStage: 'MANAGER',
  submittedAt: '2026-11-25T10:00:00', createdAt: '2026-11-24T10:00:00', updatedAt: '2026-11-25T10:00:00',
};

describe('ApprovalQueueComponent', () => {
  function setup(stage: 'MANAGER' | 'ADMIN', kind: 'TRAVEL' | 'AMENDMENT' = 'TRAVEL', overrides: Record<string, unknown> = {}) {
    const approvalApi = {
      managerQueue: vi.fn(() => of({ items: [request], page: 0, size: 20, totalElements: 1, totalPages: 1 })),
      managerHistory: vi.fn(() => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })),
      adminQueue: vi.fn(() => of({ items: [request], page: 0, size: 20, totalElements: 1, totalPages: 1 })),
      adminHistory: vi.fn(() => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })),
      ...overrides,
    };
    const amendmentApi = {
      managerQueue: vi.fn(() => of({ items: [] })),
      adminQueue: vi.fn(() => of({ items: [] })),
    };
    TestBed.configureTestingModule({
      imports: [ApprovalQueueComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { stage, kind }, paramMap: { get: () => null } } } },
        { provide: ApprovalApiService, useValue: approvalApi },
        { provide: TravelAmendmentApiService, useValue: amendmentApi },
        { provide: AuthFacadeService, useValue: { roleHints: () => [stage] } },
      ],
    });
    const fixture = TestBed.createComponent(ApprovalQueueComponent);
    fixture.detectChanges();
    return { fixture, approvalApi, amendmentApi };
  }

  it('loads the Manager assigned-team queue and current Manager decision history', () => {
    const { fixture, approvalApi } = setup('MANAGER');
    expect(approvalApi.managerQueue).toHaveBeenCalledWith(0);
    expect(approvalApi.adminQueue).not.toHaveBeenCalled();
    expect(approvalApi.managerHistory).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Chennai');
    expect(fixture.nativeElement.textContent).toContain('Employee #8');
    expect(fixture.nativeElement.textContent).toContain('decision history');
  });

  it('loads the Admin final-stage queue and Admin decision history', () => {
    const { fixture, approvalApi } = setup('ADMIN');
    expect(approvalApi.adminQueue).toHaveBeenCalledWith(0);
    expect(approvalApi.managerQueue).not.toHaveBeenCalled();
    expect(approvalApi.adminHistory).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Manager-approved queue');
  });

  it('surfaces a Manager scope 403 without pretending the queue is empty', () => {
    const { fixture } = setup('MANAGER', 'TRAVEL', {
      managerQueue: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Outside assigned team' } }))),
    });
    expect(fixture.nativeElement.textContent).toContain('do not have permission');
    expect(fixture.nativeElement.textContent).not.toContain('Queue is clear');
  });

  it('loads the role-specific amendment queue without Finance approval controls', () => {
    const { fixture, amendmentApi, approvalApi } = setup('MANAGER', 'AMENDMENT');
    expect(amendmentApi.managerQueue).toHaveBeenCalled();
    expect(amendmentApi.adminQueue).not.toHaveBeenCalled();
    expect(approvalApi.managerQueue).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('No amendments to review');
  });
});
