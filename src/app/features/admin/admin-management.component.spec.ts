import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { AdminDepartmentFormComponent } from './admin-department-form.component';
import { AdminPolicyDetailComponent } from './admin-policy-detail.component';
import { AdminUserFormComponent } from './admin-user-form.component';
import { AdminPoliciesComponent } from './admin-policies.component';
import { AdminPolicyVersionEditorComponent } from './admin-policy-version-editor.component';

const emptyPage = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };
const user = {
  id: 21,
  email: 'new.employee@aurelis.example',
  displayName: 'New Employee',
  departmentId: null,
  managerUserId: null,
  active: true,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};
const policy = {
  id: 3,
  name: 'Travel expenses',
  departmentId: null,
  departmentName: null,
  scopeKey: 'GLOBAL',
  active: false,
  version: 0,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};

describe('Admin management forms', () => {
  it('validates employee provisioning, sends the supported employee DTO, and prevents duplicate submit', async () => {
    const usersApi = {
      create: vi.fn(() => of(user)),
      getById: vi.fn(),
      updateAdministration: vi.fn(),
    };
    const departmentsApi = { list: vi.fn(() => of(emptyPage)) };
    await TestBed.configureTestingModule({
      imports: [AdminUserFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: () => null }, routeConfig: { path: 'users/create' } },
          },
        },
        { provide: UserApiService, useValue: usersApi },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminUserFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: {
        controls: {
          displayName: { setValue(value: string): void };
          email: { setValue(value: string): void };
          password: { setValue(value: string): void };
        };
      };
      save(): void;
    };
    component.save();
    expect(usersApi.create).not.toHaveBeenCalled();
    component.form.controls.displayName.setValue('New Employee');
    component.form.controls.email.setValue('new.employee@aurelis.example');
    component.form.controls.password.setValue('unit-test-only');
    component.save();
    fixture.detectChanges();
    expect(usersApi.create).toHaveBeenCalledOnce();
    expect(usersApi.create).toHaveBeenCalledWith({
      email: 'new.employee@aurelis.example',
      displayName: 'New Employee',
      password: 'unit-test-only',
      departmentId: null,
      managerUserId: null,
    });
    component.save();
    expect(usersApi.create).toHaveBeenCalledOnce();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Employee account provisioned successfully.',
    );
  });

  it('retains the current manager or clears it on user edit without exposing role controls', async () => {
    const existingUser = { ...user, departmentId: 8, managerUserId: 5 };
    const usersApi = {
      create: vi.fn(),
      getById: vi.fn(() => of(existingUser)),
      updateAdministration: vi.fn((_id: number, request: typeof existingUser) =>
        of({ ...existingUser, ...request }),
      ),
    };
    const departmentsApi = {
      list: vi.fn(() =>
        of({
          ...emptyPage,
          items: [{ id: 8, code: 'OPS', name: 'Operations', managerUserId: null, active: true }],
        }),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [AdminUserFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '21' } } } },
        { provide: UserApiService, useValue: usersApi },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminUserFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: { controls: Record<string, unknown> };
      clearManager: { set(value: boolean): void };
      save(): void;
    };
    expect('role' in component.form.controls).toBe(false);
    component.save();
    expect(usersApi.updateAdministration).toHaveBeenLastCalledWith(
      21,
      expect.objectContaining({ departmentId: 8, managerUserId: 5 }),
    );
    component.clearManager.set(true);
    component.save();
    expect(usersApi.updateAdministration).toHaveBeenLastCalledWith(
      21,
      expect.objectContaining({ managerUserId: null }),
    );
  });

  it('assigns an additional role, prevents duplicate submits, and reports success', async () => {
    const existingUser = { ...user, departmentId: 8, managerUserId: null };
    const assignment = new Subject<void>();
    const usersApi = {
      create: vi.fn(),
      getById: vi.fn(() => of(existingUser)),
      updateAdministration: vi.fn(),
      assignRole: vi.fn(() => assignment.asObservable()),
    };
    const departmentsApi = {
      list: vi.fn(() =>
        of({
          ...emptyPage,
          items: [{ id: 8, code: 'OPS', name: 'Operations', managerUserId: null, active: true }],
        }),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [AdminUserFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '21' } } } },
        { provide: UserApiService, useValue: usersApi },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminUserFormComponent);
    fixture.detectChanges();
    const selector = fixture.nativeElement.querySelector(
      'select[aria-label="Role to add"]',
    ) as HTMLSelectElement;
    selector.value = 'FINANCE';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      '[aria-labelledby="role-assignment-title"] button',
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    button.click();
    expect(usersApi.assignRole).toHaveBeenCalledOnce();
    expect(usersApi.assignRole).toHaveBeenCalledWith(21, 'FINANCE');
    expect(button.disabled).toBe(true);

    assignment.next();
    assignment.complete();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'FINANCE role assignment succeeded.',
    );
  });

  it('blocks Manager role assignment until the account has an active department', async () => {
    const unassignedUser = { ...user, departmentId: null, managerUserId: null };
    const usersApi = {
      create: vi.fn(),
      getById: vi.fn(() => of(unassignedUser)),
      updateAdministration: vi.fn(),
      assignRole: vi.fn(() => of(void 0)),
    };
    const departmentsApi = { list: vi.fn(() => of(emptyPage)) };
    await TestBed.configureTestingModule({
      imports: [AdminUserFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '21' } } } },
        { provide: UserApiService, useValue: usersApi },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminUserFormComponent);
    fixture.detectChanges();
    const selector = fixture.nativeElement.querySelector(
      'select[aria-label="Role to add"]',
    ) as HTMLSelectElement;
    selector.value = 'MANAGER';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      '[aria-labelledby="role-assignment-title"] button',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Assign this account to an active department before granting MANAGER.',
    );
    expect(usersApi.assignRole).not.toHaveBeenCalled();
  });

  it('requires confirmation before granting ADMIN', async () => {
    const existingUser = { ...user, departmentId: 8, managerUserId: null };
    const usersApi = {
      create: vi.fn(),
      getById: vi.fn(() => of(existingUser)),
      updateAdministration: vi.fn(),
      assignRole: vi.fn(() => of(void 0)),
    };
    const departmentsApi = {
      list: vi.fn(() =>
        of({
          ...emptyPage,
          items: [{ id: 8, code: 'OPS', name: 'Operations', managerUserId: null, active: true }],
        }),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [AdminUserFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '21' } } } },
        { provide: UserApiService, useValue: usersApi },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();

    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    const fixture = TestBed.createComponent(AdminUserFormComponent);
    fixture.detectChanges();
    const selector = fixture.nativeElement.querySelector(
      'select[aria-label="Role to add"]',
    ) as HTMLSelectElement;
    selector.value = 'ADMIN';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector(
      '[aria-labelledby="role-assignment-title"] button',
    ) as HTMLButtonElement;

    button.click();
    expect(confirm).toHaveBeenCalledOnce();
    expect(usersApi.assignRole).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    button.click();
    expect(usersApi.assignRole).toHaveBeenCalledOnce();
    expect(usersApi.assignRole).toHaveBeenCalledWith(21, 'ADMIN');
    vi.unstubAllGlobals();
  });

  it('requires a valid policy name before policy creation', async () => {
    const api = {
      createAdminPolicy: vi.fn(() => of(policy)),
      listAdminPolicies: vi.fn(),
      getAdminPolicy: vi.fn(),
      updateAdminPolicy: vi.fn(),
      adminVersionHistory: vi.fn(),
      createAdminVersion: vi.fn(),
      updateAdminVersion: vi.fn(),
      activateAdminVersion: vi.fn(),
      deactivateAdminVersion: vi.fn(),
    };
    const departmentsApi = { list: vi.fn(() => of(emptyPage)) };
    await TestBed.configureTestingModule({
      imports: [AdminPoliciesComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { routeConfig: { path: 'policies/create' } } },
        },
        { provide: ExpensePolicyApiService, useValue: api },
        { provide: DepartmentApiService, useValue: departmentsApi },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminPoliciesComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: { controls: { name: { setValue(value: string): void } } };
      createPolicy(): void;
    };
    component.createPolicy();
    expect(api.createAdminPolicy).not.toHaveBeenCalled();
    component.form.controls.name.setValue('Global travel expenses');
    component.createPolicy();
    fixture.detectChanges();
    expect(api.createAdminPolicy).toHaveBeenCalledWith({
      name: 'Global travel expenses',
      departmentId: null,
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Policy created.');
  });

  it('maps policy rule types to the backend scope and INR payload for a new draft', async () => {
    const api = {
      getAdminPolicy: vi.fn(() => of(policy)),
      adminVersionHistory: vi.fn(() => of([])),
      createAdminVersion: vi.fn(() =>
        of({
          id: 8,
          policyId: 3,
          revision: 1,
          status: 'DRAFT',
          effectiveFrom: '2026-12-01',
          effectiveTo: null,
          version: 0,
          createdAt: '2026-11-26T00:00:00Z',
          publishedAt: null,
          rules: [],
        }),
      ),
      updateAdminVersion: vi.fn(),
      updateAdminPolicy: vi.fn(),
      listAdminPolicies: vi.fn(),
      createAdminPolicy: vi.fn(),
      activateAdminVersion: vi.fn(),
      deactivateAdminVersion: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [AdminPolicyVersionEditorComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: (key: string) => (key === 'id' ? '3' : null) } },
          },
        },
        { provide: ExpensePolicyApiService, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminPolicyVersionEditorComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: {
        controls: {
          effectiveFrom: { setValue(value: string): void };
          rules: {
            at(index: number): {
              controls: {
                ruleCode: { setValue(value: string): void };
                configuredAmount: { setValue(value: number): void };
              };
            };
          };
        };
      };
      save(): void;
    };
    component.save();
    expect(api.createAdminVersion).not.toHaveBeenCalled();
    component.form.controls.effectiveFrom.setValue('2026-12-01');
    const rule = component.form.controls.rules.at(0);
    rule.controls.ruleCode.setValue('FOOD_ENTRY');
    rule.controls.configuredAmount.setValue(2500);
    component.save();
    expect(api.createAdminVersion).toHaveBeenCalledWith(3, {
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
          enforcementLevel: 'BLOCK',
        },
      ],
    });
  });

  it('creates a department with the supported fields and no invented manager assignment', async () => {
    const created = { id: 14, code: 'OPS', name: 'Operations', managerUserId: null, active: true };
    const api = {
      getById: vi.fn(),
      list: vi.fn(),
      create: vi.fn(() => of(created)),
      update: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [AdminDepartmentFormComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
        { provide: DepartmentApiService, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminDepartmentFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: {
        controls: {
          code: { setValue(value: string): void };
          name: { setValue(value: string): void };
        };
      };
      save(): void;
    };
    component.form.controls.code.setValue('ops');
    component.form.controls.name.setValue('Operations');
    component.save();
    fixture.detectChanges();
    expect(api.create).toHaveBeenCalledWith({
      code: 'OPS',
      name: 'Operations',
      managerUserId: null,
      active: true,
    });
    component.save();
    expect(api.create).toHaveBeenCalledOnce();
  });

  it('requires explicit confirmation before activating a policy version and refreshes backend state', async () => {
    const draft = {
      id: 9,
      policyId: 3,
      revision: 2,
      status: 'DRAFT',
      effectiveFrom: '2026-12-01',
      effectiveTo: null,
      version: 0,
      createdAt: '2026-11-26T00:00:00Z',
      publishedAt: null,
      rules: [],
    };
    const active = { ...draft, status: 'ACTIVE', publishedAt: '2026-11-26T01:00:00Z' };
    const api = {
      getAdminPolicy: vi.fn(() => of(policy)),
      adminVersionHistory: vi.fn(() => of([draft])),
      activateAdminVersion: vi.fn(() => of(active)),
      deactivateAdminVersion: vi.fn(),
      updateAdminPolicy: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [AdminPolicyDetailComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '3' } } } },
        { provide: ExpensePolicyApiService, useValue: api },
      ],
    }).compileComponents();
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    const fixture = TestBed.createComponent(AdminPolicyDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      setActive(version: typeof draft, activate: boolean): void;
    };
    component.setActive(draft, true);
    fixture.detectChanges();
    expect(globalThis.confirm).toHaveBeenCalledOnce();
    expect(api.activateAdminVersion).toHaveBeenCalledWith(3, 9);
    expect(api.getAdminPolicy).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
