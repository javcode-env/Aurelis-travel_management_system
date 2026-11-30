import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ItineraryApiService } from '../../core/services/itinerary-api.service';
import { StayResponse, TravelSegmentResponse } from '../../shared/models/itinerary.model';
import { DraftItineraryComponent } from './draft-itinerary.component';

const segment: TravelSegmentResponse = {
  id: 8,
  travelRequestId: 7,
  mode: 'FLIGHT',
  origin: 'Bengaluru',
  destination: 'Chennai',
  departureUtc: '2026-12-10T10:00:00',
  arrivalUtc: '2026-12-10T11:00:00',
  bookingReference: null,
};
const stay: StayResponse = {
  id: 9,
  travelRequestId: 7,
  propertyName: 'Central Hotel',
  address: 'Chennai',
  checkinUtc: '2026-12-10T12:00:00',
  checkoutUtc: '2026-12-11T10:00:00',
};

describe('DraftItineraryComponent', () => {
  let api: {
    addSegment: ReturnType<typeof vi.fn>;
    updateSegment: ReturnType<typeof vi.fn>;
    addStay: ReturnType<typeof vi.fn>;
    updateStay: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    api = {
      addSegment: vi.fn(() => of(segment)),
      updateSegment: vi.fn(() => of(segment)),
      addStay: vi.fn(() => of(stay)),
      updateStay: vi.fn(() => of(stay)),
    };
    await TestBed.configureTestingModule({
      imports: [DraftItineraryComponent],
      providers: [provideHttpClient(), { provide: ItineraryApiService, useValue: api }],
    }).compileComponents();
  });

  function create(
    editable: boolean,
    segments: readonly TravelSegmentResponse[] = [],
    stays: readonly StayResponse[] = [],
  ) {
    const fixture = TestBed.createComponent(DraftItineraryComponent);
    fixture.componentRef.setInput('requestId', 7);
    fixture.componentRef.setInput('editable', editable);
    fixture.componentRef.setInput('segments', segments);
    fixture.componentRef.setInput('stays', stays);
    fixture.detectChanges();
    return fixture;
  }

  it('adds a valid segment and serializes UTC wall-clock values for the backend DTO', () => {
    const fixture = create(true);
    const component = fixture.componentInstance as unknown as {
      openSegmentForm: () => void;
      saveSegment: () => void;
      segmentForm: {
        controls: {
          origin: { setValue: (value: string) => void };
          destination: { setValue: (value: string) => void };
          departureUtc: { setValue: (value: string) => void };
          arrivalUtc: { setValue: (value: string) => void };
        };
      };
    };
    component.openSegmentForm();
    component.segmentForm.controls.origin.setValue(' Bengaluru ');
    component.segmentForm.controls.destination.setValue('Chennai');
    component.segmentForm.controls.departureUtc.setValue('2026-12-10T10:00');
    component.segmentForm.controls.arrivalUtc.setValue('2026-12-10T11:00');
    component.saveSegment();

    expect(api.addSegment).toHaveBeenCalledWith(7, {
      mode: 'FLIGHT',
      origin: 'Bengaluru',
      destination: 'Chennai',
      departureUtc: '2026-12-10T10:00:00',
      arrivalUtc: '2026-12-10T11:00:00',
      bookingReference: null,
    });
  });

  it('updates an existing segment and rejects reversed segment times', () => {
    const fixture = create(true, [segment]);
    const component = fixture.componentInstance as unknown as {
      editSegment: (value: TravelSegmentResponse) => void;
      saveSegment: () => void;
      segmentForm: {
        controls: {
          departureUtc: { setValue: (value: string) => void };
          arrivalUtc: { setValue: (value: string) => void };
        };
      };
    };
    component.editSegment(segment);
    component.segmentForm.controls.departureUtc.setValue('2026-12-10T12:00');
    component.segmentForm.controls.arrivalUtc.setValue('2026-12-10T11:00');
    component.saveSegment();
    expect(api.updateSegment).not.toHaveBeenCalled();

    component.segmentForm.controls.departureUtc.setValue('2026-12-10T10:30');
    component.saveSegment();
    expect(api.updateSegment).toHaveBeenCalledWith(
      8,
      expect.objectContaining({ departureUtc: '2026-12-10T10:30:00' }),
    );
  });

  it('adds and updates accommodation using the existing stay contract', () => {
    const fixture = create(true, [], [stay]);
    const component = fixture.componentInstance as unknown as {
      openStayForm: () => void;
      editStay: (value: StayResponse) => void;
      saveStay: () => void;
      stayForm: {
        controls: {
          propertyName: { setValue: (value: string) => void };
          address: { setValue: (value: string) => void };
          checkinUtc: { setValue: (value: string) => void };
          checkoutUtc: { setValue: (value: string) => void };
        };
      };
    };
    component.openStayForm();
    component.stayForm.controls.propertyName.setValue('New hotel');
    component.stayForm.controls.address.setValue('Chennai');
    component.stayForm.controls.checkinUtc.setValue('2026-12-10T12:00');
    component.stayForm.controls.checkoutUtc.setValue('2026-12-11T10:00');
    component.saveStay();
    expect(api.addStay).toHaveBeenCalledWith(7, {
      propertyName: 'New hotel',
      address: 'Chennai',
      checkinUtc: '2026-12-10T12:00:00',
      checkoutUtc: '2026-12-11T10:00:00',
    });

    component.editStay(stay);
    component.saveStay();
    expect(api.updateStay).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ propertyName: 'Central Hotel' }),
    );
  });

  it('does not expose or invoke direct itinerary edits when the request is not a draft', () => {
    const fixture = create(false, [segment], [stay]);
    const component = fixture.componentInstance as unknown as {
      openSegmentForm: () => void;
      openStayForm: () => void;
      saveSegment: () => void;
      saveStay: () => void;
    };
    component.openSegmentForm();
    component.openStayForm();
    component.saveSegment();
    component.saveStay();
    fixture.detectChanges();

    expect(api.addSegment).not.toHaveBeenCalled();
    expect(api.addStay).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Direct changes are disabled after submission',
    );
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.itinerary-card__edit'),
    ).toHaveLength(0);
  });
});
