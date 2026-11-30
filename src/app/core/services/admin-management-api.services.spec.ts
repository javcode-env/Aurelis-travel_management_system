import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DepartmentApiService } from './department-api.service';
import { ExpensePolicyApiService } from './expense-policy-api.service';
import { UserApiService } from './user-api.service';

describe('Admin management API services', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('provisions employees and updates Admin user profiles using the existing DTO shape', () => {
    const api = TestBed.inject(UserApiService);
    const create = {
      email: 'staff@aurelis.example',
      password: 'unit-test-only',
      displayName: 'Staff Member',
      departmentId: 8,
      managerUserId: null,
    };
    const update = {
      email: 'staff@aurelis.example',
      displayName: 'Staff Member',
      departmentId: 8,
      managerUserId: null,
      active: true,
    };
    api.create(create).subscribe();
    api.updateAdministration(17, update).subscribe();

    const provision = http.expectOne('/api/v1/users');
    expect(provision.request.method).toBe('POST');
    expect(provision.request.body).toEqual(create);
    provision.flush({});
    const edit = http.expectOne('/api/v1/users/17');
    expect(edit.request.method).toBe('PATCH');
    expect(edit.request.body).toEqual(update);
    edit.flush({});
  });

  it('assigns an additional supported role through the dedicated Admin route', () => {
    const api = TestBed.inject(UserApiService);
    api.assignRole(17, 'MANAGER').subscribe();

    const assignment = http.expectOne('/api/v1/admin/users/17/roles');
    expect(assignment.request.method).toBe('POST');
    expect(assignment.request.body).toEqual({ roleCode: 'MANAGER' });
    assignment.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('uses the supported department list, create and update routes', () => {
    const api = TestBed.inject(DepartmentApiService);
    const request = { code: 'OPERATIONS', name: 'Operations', managerUserId: null, active: true };
    api.list().subscribe();
    api.create(request).subscribe();
    api.update(6, request).subscribe();
    const list = http.expectOne('/api/v1/departments?page=0&size=50');
    expect(list.request.method).toBe('GET');
    list.flush({ items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    const create = http.expectOne('/api/v1/departments');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(request);
    create.flush({});
    const update = http.expectOne('/api/v1/departments/6');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual(request);
    update.flush({});
  });

  it('uses the verified Admin expense policy and version lifecycle routes', () => {
    const api = TestBed.inject(ExpensePolicyApiService);
    const policy = { name: 'Travel expenses', departmentId: null };
    const version = {
      effectiveFrom: '2026-12-01',
      effectiveTo: null,
      rules: [
        {
          ruleCode: 'FOOD_ENTRY',
          ruleType: 'MAX_PER_ENTRY',
          category: 'FOOD',
          limitScope: 'ENTRY',
          configuredAmount: 2500,
          currency: 'INR',
          enforcementLevel: 'WARNING',
        },
      ],
    } as const;
    const updateVersion = { effectiveFrom: '2026-12-01', rules: version.rules };
    api.listAdminPolicies().subscribe();
    api.getAdminPolicy(2).subscribe();
    api.createAdminPolicy(policy).subscribe();
    api.updateAdminPolicy(2, { name: 'Updated expenses' }).subscribe();
    api.adminVersionHistory(2).subscribe();
    api.createAdminVersion(2, version).subscribe();
    api.updateAdminVersion(2, 9, updateVersion).subscribe();
    api.activateAdminVersion(2, 9).subscribe();
    api.deactivateAdminVersion(2, 9).subscribe();

    const request = http.expectOne('/api/v1/admin/expense-policies?page=0&size=20');
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    const get = http.expectOne(
      (req) => req.url === '/api/v1/admin/expense-policies/2' && req.method === 'GET',
    );
    get.flush({});
    const create = http.expectOne('/api/v1/admin/expense-policies');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(policy);
    create.flush({});
    const update = http.expectOne(
      (req) => req.url === '/api/v1/admin/expense-policies/2' && req.method === 'PATCH',
    );
    update.flush({});
    const history = http.expectOne(
      (req) => req.url === '/api/v1/admin/expense-policies/2/versions' && req.method === 'GET',
    );
    history.flush([]);
    const createVersion = http.expectOne(
      (req) => req.url === '/api/v1/admin/expense-policies/2/versions' && req.method === 'POST',
    );
    expect(createVersion.request.body).toEqual(version);
    createVersion.flush({});
    const updateVersionRequest = http.expectOne('/api/v1/admin/expense-policies/2/versions/9');
    expect(updateVersionRequest.request.method).toBe('PATCH');
    expect(updateVersionRequest.request.body).toEqual(updateVersion);
    updateVersionRequest.flush({});
    const activate = http.expectOne('/api/v1/admin/expense-policies/2/versions/9/activate');
    expect(activate.request.method).toBe('POST');
    expect(activate.request.body).toBeNull();
    activate.flush({});
    const deactivate = http.expectOne('/api/v1/admin/expense-policies/2/versions/9/deactivate');
    expect(deactivate.request.method).toBe('POST');
    expect(deactivate.request.body).toBeNull();
    deactivate.flush({});
  });
});
