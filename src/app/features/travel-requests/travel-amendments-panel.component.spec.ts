import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import {
  TravelAmendmentCreateRequest,
  TravelAmendmentResponse,
  TravelItineraryVersionResponse,
} from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { TravelAmendmentEditorComponent } from './travel-amendment-editor.component';
import { TravelAmendmentsPanelComponent } from './travel-amendments-panel.component';

function datePlus(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const travelRequest: TravelRequestResponse = {
  id: 7,
  employeeId: 2,
  departmentSnapshotId: 4,
  departmentCodeSnapshot: 'OPS',
  departmentNameSnapshot: 'Operations',
  destination: 'Singapore',
  purpose: 'Customer planning',
  startDate: datePlus(3),
  endDate: datePlus(5),
  tripTimezone: 'Asia/Singapore',
  estimatedBudget: 4000,
  currency: 'INR',
  travelClass: 'ECONOMY',
  status: 'APPROVED',
  currentStage: null,
  submittedAt: '2026-01-01T10:00:00',
  createdAt: '',
  updatedAt: '',
};
const snapshot = {
  destination: travelRequest.destination,
  purpose: travelRequest.purpose,
  startDate: travelRequest.startDate,
  endDate: travelRequest.endDate,
  tripTimezone: travelRequest.tripTimezone,
  estimatedBudget: travelRequest.estimatedBudget,
  currency: 'INR',
  travelClass: 'ECONOMY' as const,
  segments: [],
  stays: [],
};
const draft: TravelAmendmentResponse = {
  id: 15,
  travelRequestId: 7,
  createdById: 2,
  status: 'DRAFT',
  reason: 'Schedule change',
  baseRequestVersion: 0,
  proposedItinerary: snapshot,
  createdAt: '',
  updatedAt: '',
  submittedAt: null,
  decisions: [],
};
const history: TravelItineraryVersionResponse = {
  id: 1,
  travelRequestId: 7,
  revision: 0,
  amendmentId: null,
  snapshot,
  createdById: 2,
  createdAt: '',
};

describe('TravelAmendmentsPanelComponent', () => {
  let api: {
    listForRequest: ReturnType<typeof vi.fn>;
    listItineraryVersions: ReturnType<typeof vi.fn>;
    createForRequest: ReturnType<typeof vi.fn>;
    updateDraft: ReturnType<typeof vi.fn>;
    submitDraft: ReturnType<typeof vi.fn>;
    cancelDraft: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    api = {
      listForRequest: vi.fn(() => of([])),
      listItineraryVersions: vi.fn(() => of([history])),
      createForRequest: vi.fn((_id: number, body: TravelAmendmentCreateRequest) =>
        of({ ...draft, ...body, id: 16 }),
      ),
      updateDraft: vi.fn((_id: number, body: TravelAmendmentCreateRequest) =>
        of({ ...draft, ...body }),
      ),
      submitDraft: vi.fn(() =>
        of({ ...draft, status: 'PENDING_MANAGER_APPROVAL', submittedAt: '2026-11-26T10:00:00' }),
      ),
      cancelDraft: vi.fn(() => of({ ...draft, status: 'CANCELLED' })),
    };
    await TestBed.configureTestingModule({
      imports: [TravelAmendmentsPanelComponent],
      providers: [{ provide: TravelAmendmentApiService, useValue: api }],
    }).compileComponents();
  });

  function render(items: readonly TravelAmendmentResponse[] = []) {
    api.listForRequest.mockReturnValue(of(items));
    const fixture = TestBed.createComponent(TravelAmendmentsPanelComponent);
    fixture.componentRef.setInput('request', travelRequest);
    fixture.componentRef.setInput('segments', []);
    fixture.componentRef.setInput('stays', []);
    fixture.componentRef.setInput('itineraryLoaded', true);
    fixture.detectChanges();
    return fixture;
  }

  function amendmentEditor(fixture: ComponentFixture<TravelAmendmentsPanelComponent>) {
    return fixture.debugElement.query(By.directive(TravelAmendmentEditorComponent))
      .componentInstance as unknown as {
      form: {
        controls: {
          reason: { value: string; setValue: (value: string) => void };
          destination: { setValue: (value: string) => void };
        };
      };
      save: () => void;
    };
  }

  it('loads immutable itinerary history and opens a new amendment only for eligible trips', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Revision 0');
    expect(element.textContent).toContain('Original itinerary snapshot');
    expect(element.textContent).toContain('Propose itinerary change');
  });

  it('creates a draft amendment from an edited proposal without changing the effective request', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    const start = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Propose itinerary change'),
    );
    start?.click();
    fixture.detectChanges();
    const editor = amendmentEditor(fixture);
    editor.form.controls.reason.setValue('Meeting moved');
    editor.form.controls.destination.setValue('Singapore');
    editor.save();
    fixture.detectChanges();

    expect(api.createForRequest).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        reason: 'Meeting moved',
        proposedItinerary: expect.objectContaining({
          destination: 'Singapore',
          currency: 'INR',
          segments: [],
          stays: [],
        }),
      }),
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Draft amendment created.',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Manager approval is followed by Admin approval; only final Admin approval applies the proposed snapshot.',
    );
  });

  it('lets an employee edit, submit and cancel only an unsubmitted draft', () => {
    const fixture = render([draft]);
    const element = fixture.nativeElement as HTMLElement;
    const edit = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Edit draft'),
    );
    edit?.click();
    fixture.detectChanges();
    const editor = amendmentEditor(fixture);
    expect(editor.form.controls.reason.value).toBe('Schedule change');
    editor.form.controls.reason.setValue('Updated reason');
    editor.save();
    fixture.detectChanges();
    expect(api.updateDraft).toHaveBeenCalledWith(
      15,
      expect.objectContaining({ reason: 'Updated reason' }),
    );

    const submit = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Submit for approval'),
    );
    submit?.click();
    fixture.detectChanges();
    const confirmSubmit = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Submit amendment'),
    );
    confirmSubmit?.click();
    fixture.detectChanges();
    expect(api.submitDraft).toHaveBeenCalledWith(15);
    expect(element.textContent).toContain('Awaiting assigned Manager review');
    expect(
      [...element.querySelectorAll('button')].some((button) =>
        button.textContent?.includes('Edit draft'),
      ),
    ).toBe(false);
  });

  it('confirms cancellation of a draft and displays a rejection reason from response history', () => {
    const rejected: TravelAmendmentResponse = {
      ...draft,
      id: 16,
      status: 'REJECTED',
      decisions: [
        {
          stage: 'MANAGER',
          decision: 'REJECTED',
          actorId: 8,
          reason: 'Travel dates overlap with a blackout period',
          decidedAt: '2026-11-25T10:00:00',
        },
      ],
    };
    const fixture = render([draft, rejected]);
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Travel dates overlap with a blackout period');
    const cancel = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Cancel draft'),
    );
    cancel?.click();
    fixture.detectChanges();
    const confirm = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Cancel draft'),
    );
    confirm?.click();
    fixture.detectChanges();
    expect(api.cancelDraft).toHaveBeenCalledWith(15);
    expect(element.textContent).toContain('Cancelled before submission');
  });
});
