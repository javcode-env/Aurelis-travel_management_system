import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { ItineraryApiService } from '../../core/services/itinerary-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { TravelRequestDetailComponent } from './travel-request-detail.component';

const request: TravelRequestResponse = {
  id: 21,
  employeeId: 4,
  departmentSnapshotId: 5,
  departmentCodeSnapshot: 'OPS',
  departmentNameSnapshot: 'Operations',
  destination: 'Tokyo',
  purpose: 'Client meeting',
  startDate: '2026-08-10',
  endDate: '2026-08-12',
  tripTimezone: 'Asia/Tokyo',
  estimatedBudget: 1500,
  currency: 'INR',
  travelClass: 'ECONOMY',
  status: 'DRAFT',
  currentStage: null,
  submittedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
};

describe('TravelRequestDetailComponent', () => {
  let requestApi: {
    getById: ReturnType<typeof vi.fn>;
    updateDraft: ReturnType<typeof vi.fn>;
    listApprovalSteps: ReturnType<typeof vi.fn>;
    submit: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    requestApi = {
      getById: vi.fn(() => of(request)),
      updateDraft: vi.fn(() => of(request)),
      listApprovalSteps: vi.fn(() =>
        of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }),
      ),
      submit: vi.fn(() =>
        of({
          ...request,
          status: 'SUBMITTED',
          currentStage: 'MANAGER',
          submittedAt: '2026-11-26T10:00:00',
        }),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [TravelRequestDetailComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '21' } } } },
        { provide: TravelRequestApiService, useValue: requestApi },
        {
          provide: TravelAmendmentApiService,
          useValue: { listForRequest: () => of([]), listItineraryVersions: () => of([]) },
        },
        {
          provide: ItineraryApiService,
          useValue: {
            listSegments: () =>
              of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 }),
            listStays: () => of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 }),
          },
        },
        {
          provide: ExpenseApiService,
          useValue: {
            getClaimForRequest: () =>
              of({
                id: 31,
                travelRequestId: 21,
                status: 'OPEN',
                totalAmount: 0,
                currency: 'USD',
                version: 1,
                firstSubmittedAt: null,
                submittedAt: null,
                approvedAt: null,
                decisionActorId: null,
                decisionAt: null,
                decisionReason: null,
              }),
            listEntries: () =>
              of({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 }),
            getReceipt: vi.fn(() => of(null)),
          },
        },
      ],
    }).compileComponents();
  });

  it('validates date order and submits the existing draft update DTO', () => {
    const fixture = TestBed.createComponent(TravelRequestDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      startEditing: () => void;
      saveRequest: () => void;
      today: string;
      editForm: {
        controls: {
          startDate: { setValue: (value: string) => void };
          endDate: { setValue: (value: string) => void };
        };
      };
    };
    component.startEditing();
    const tomorrow = new Date(`${component.today}T00:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowValue = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    component.editForm.controls.startDate.setValue(tomorrowValue);
    component.editForm.controls.endDate.setValue(component.today);
    component.saveRequest();
    expect(requestApi.updateDraft).not.toHaveBeenCalled();

    component.editForm.controls.startDate.setValue(component.today);
    component.saveRequest();
    expect(requestApi.updateDraft).toHaveBeenCalledWith(21, {
      destination: 'Tokyo',
      purpose: 'Client meeting',
      startDate: component.today,
      endDate: component.today,
      tripTimezone: 'Asia/Tokyo',
      estimatedBudget: 1500,
      currency: 'INR',
      travelClass: 'ECONOMY',
    });
  });

  it('submits only after confirmation and refreshes the request and approval history', () => {
    const fixture = TestBed.createComponent(TravelRequestDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      confirmSubmit: { set: (value: boolean) => void };
      submitRequest: () => void;
      canEditDraft: () => boolean;
      request: () => TravelRequestResponse | null;
    };

    component.submitRequest();
    expect(requestApi.submit).not.toHaveBeenCalled();
    component.confirmSubmit.set(true);
    component.submitRequest();

    expect(requestApi.submit).toHaveBeenCalledWith(21);
    expect(component.request()?.status).toBe('SUBMITTED');
    expect(component.canEditDraft()).toBe(false);
    expect(requestApi.listApprovalSteps).toHaveBeenCalledTimes(2);
  });

  it('shows the backend 422 message without fabricating a policy evaluation DTO', () => {
    requestApi.submit.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            statusText: 'Unprocessable Entity',
            error: {
              timestamp: '',
              status: 422,
              error: 'Unprocessable Entity',
              message: 'Travel policy evaluation is not exposed by this endpoint.',
              path: '/api/v1/travel-requests/21/submit',
            },
          }),
      ),
    );
    const fixture = TestBed.createComponent(TravelRequestDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      confirmSubmit: { set: (value: boolean) => void };
      submitRequest: () => void;
      submitPolicyNotice: () => boolean;
    };
    component.confirmSubmit.set(true);
    component.submitRequest();
    fixture.detectChanges();

    expect(component.submitPolicyNotice()).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Travel policy evaluation is not exposed by this endpoint.',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'there are no policy findings or warnings available to display',
    );
  });
});
