import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ItineraryApiService } from './itinerary-api.service';
import { TravelAmendmentApiService } from './travel-amendment-api.service';
import { TravelRequestApiService } from './travel-request-api.service';

describe('travel management API services', () => {
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates, submits and reads approval steps on the documented request routes', () => {
    const service = TestBed.inject(TravelRequestApiService);
    const createBody = {
      destination: 'Chennai',
      purpose: 'Customer visit',
      startDate: '2026-08-10',
      endDate: '2026-08-11',
      tripTimezone: 'Asia/Kolkata',
      estimatedBudget: 2500,
      currency: 'INR' as const,
      travelClass: 'ECONOMY' as const,
    };
    service.create(createBody).subscribe();
    const create = httpTesting.expectOne('/api/v1/travel-requests');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(createBody);
    create.flush({});

    service.submit(7).subscribe();
    const submit = httpTesting.expectOne('/api/v1/travel-requests/7/submit');
    expect(submit.request.method).toBe('POST');
    expect(submit.request.body).toBeNull();
    submit.flush({});

    service.listApprovalSteps(7).subscribe();
    const history = httpTesting.expectOne(
      '/api/v1/travel-requests/7/approval-steps?page=0&size=20',
    );
    expect(history.request.method).toBe('GET');
    history.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('uses the supported segment and stay create, read and update routes only', () => {
    const service = TestBed.inject(ItineraryApiService);
    const segment = {
      mode: 'FLIGHT' as const,
      origin: 'Bengaluru',
      destination: 'Chennai',
      departureUtc: '2026-08-10T10:00:00',
      arrivalUtc: '2026-08-10T11:00:00',
      bookingReference: null,
    };
    const stay = {
      propertyName: 'Hotel',
      address: 'Chennai',
      checkinUtc: '2026-08-10T12:00:00',
      checkoutUtc: '2026-08-11T10:00:00',
    };
    service.addSegment(7, segment).subscribe();
    service.listSegments(7).subscribe();
    service.updateSegment(8, segment).subscribe();
    service.addStay(7, stay).subscribe();
    service.listStays(7).subscribe();
    service.updateStay(9, stay).subscribe();

    const expected = [
      ['/api/v1/travel-requests/7/segments', 'POST', segment],
      ['/api/v1/travel-requests/7/segments?page=0&size=50', 'GET', null],
      ['/api/v1/travel-segments/8', 'PATCH', segment],
      ['/api/v1/travel-requests/7/stays', 'POST', stay],
      ['/api/v1/travel-requests/7/stays?page=0&size=50', 'GET', null],
      ['/api/v1/stays/9', 'PATCH', stay],
    ] as const;
    for (const [url, method, body] of expected) {
      const request = httpTesting.expectOne(
        (candidate) => candidate.urlWithParams === url && candidate.method === method,
      );
      expect(request.request.method).toBe(method);
      if (method !== 'GET') expect(request.request.body).toEqual(body);
      request.flush({});
    }
  });

  it('uses only the documented employee amendment and itinerary history endpoints', () => {
    const service = TestBed.inject(TravelAmendmentApiService);
    const body = {
      reason: 'Schedule change',
      proposedItinerary: {
        destination: 'Chennai',
        purpose: 'Customer visit',
        startDate: '2026-08-10',
        endDate: '2026-08-11',
        tripTimezone: 'Asia/Kolkata',
        estimatedBudget: 2500,
        currency: 'INR',
        travelClass: 'ECONOMY' as const,
        segments: [],
        stays: [],
      },
    };
    service.createForRequest(7, body).subscribe();
    service.listForRequest(7).subscribe();
    service.getById(11).subscribe();
    service.updateDraft(11, body).subscribe();
    service.submitDraft(11).subscribe();
    service.cancelDraft(11).subscribe();
    service.listItineraryVersions(7).subscribe();

    const expected = [
      ['/api/v1/travel-requests/7/amendments', 'POST', body],
      ['/api/v1/travel-requests/7/amendments', 'GET', null],
      ['/api/v1/travel-amendments/11', 'GET', null],
      ['/api/v1/travel-amendments/11', 'PATCH', body],
      ['/api/v1/travel-amendments/11/submit', 'POST', null],
      ['/api/v1/travel-amendments/11/cancel', 'POST', null],
      ['/api/v1/travel-requests/7/itinerary/versions', 'GET', null],
    ] as const;
    for (const [url, method, requestBody] of expected) {
      const request = httpTesting.expectOne(
        (candidate) => candidate.urlWithParams === url && candidate.method === method,
      );
      expect(request.request.method).toBe(method);
      if (requestBody !== null) expect(request.request.body).toEqual(requestBody);
      request.flush(method === 'GET' && url.endsWith('/amendments') ? [] : {});
    }
  });
});
