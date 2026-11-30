import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { ManagerHistoryComponent } from './manager-history.component';

describe('ManagerHistoryComponent', () => {
  const response = {
    items: [
      {
        id: 71,
        travelRequestId: 31,
        stepOrder: 1,
        stage: 'MANAGER',
        assignedUserId: 5,
        assignedRoleId: null,
        status: 'APPROVED',
        version: 2,
        decisionActorId: 5,
        decisionAt: '2026-11-26T10:00:00',
        decisionComment: 'Reviewed',
        justification: null,
      },
    ],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
  };

  function setup(history: ReturnType<typeof vi.fn> = vi.fn(() => of(response))) {
    TestBed.configureTestingModule({
      imports: [ManagerHistoryComponent],
      providers: [{ provide: ApprovalApiService, useValue: { managerHistory: history } }],
    });
    const fixture = TestBed.createComponent(ManagerHistoryComponent);
    fixture.detectChanges();
    return { fixture, history };
  }

  it('loads and renders the current Manager decision history', () => {
    const { fixture, history } = setup();
    expect(history).toHaveBeenCalledWith(0, 20);
    expect(fixture.nativeElement.textContent).toContain('Team decision history');
    expect(fixture.nativeElement.textContent).toContain('#31');
    expect(fixture.nativeElement.textContent).toContain('Reviewed');
  });

  it('shows backend permission errors instead of an empty history', () => {
    const { fixture } = setup(
      vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403 }))),
    );
    expect(fixture.nativeElement.textContent).toContain('You do not have permission');
    expect(fixture.nativeElement.textContent).not.toContain('No decisions recorded');
  });
});
