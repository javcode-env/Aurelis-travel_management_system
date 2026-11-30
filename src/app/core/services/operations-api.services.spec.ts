import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuditApiService } from './audit-api.service';
import { WorkflowApiService } from './workflow-api.service';

describe('workflow and audit API services', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reads and configures workflows using the existing API contract', () => {
    const api = TestBed.inject(WorkflowApiService);
    api.getForDepartment(5).subscribe();
    const get = http.expectOne('/api/v1/workflows/5?activeOnly=false');
    expect(get.request.method).toBe('GET');
    get.flush({
      id: 12,
      departmentId: 5,
      active: true,
      version: 1,
      updatedAt: '2026-11-27T10:00:00',
      stages: [],
    });

    const request = {
      departmentId: 5,
      active: true,
      stages: [
        { stepOrder: 1, stage: 'MANAGER' },
        { stepOrder: 2, stage: 'ADMIN' },
      ],
    };
    api.createOrReplace(request).subscribe();
    const post = http.expectOne('/api/v1/workflows');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(request);
    post.flush({
      id: 12,
      departmentId: 5,
      active: true,
      version: 2,
      updatedAt: '2026-11-27T10:00:00',
      stages: [],
    });
  });

  it('requests Admin entity timelines with exact entity filters and paging', () => {
    const api = TestBed.inject(AuditApiService);
    api.entityTimeline('travel_request', 42, 1, 20).subscribe();
    const request = http.expectOne(
      '/api/v1/audit?entityType=travel_request&entityId=42&page=1&size=20',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 1, size: 20, totalElements: 0, totalPages: 1 });
  });
});
