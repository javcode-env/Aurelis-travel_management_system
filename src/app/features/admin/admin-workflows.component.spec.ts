import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { AdminWorkflowsComponent } from './admin-workflows.component';

const departments = {
  items: [{ id: 5, code: 'OPS', name: 'Operations', managerUserId: 9, active: true }],
  page: 0,
  size: 100,
  totalElements: 1,
  totalPages: 1,
};
const definition = {
  id: 12,
  departmentId: 5,
  active: true,
  version: 2,
  updatedAt: '2026-11-25T10:00:00',
  stages: [
    { id: 1, stepOrder: 1, stage: 'MANAGER' },
    { id: 2, stepOrder: 2, stage: 'ADMIN' },
  ],
};

describe('AdminWorkflowsComponent', () => {
  function setup(
    getForDepartment = vi.fn(() => of(definition)),
    createOrReplace = vi.fn(() => of(definition)),
  ) {
    const departmentApi = { list: vi.fn(() => of(departments)) };
    const workflowApi = { getForDepartment, createOrReplace };
    TestBed.configureTestingModule({
      imports: [AdminWorkflowsComponent],
      providers: [
        { provide: DepartmentApiService, useValue: departmentApi },
        { provide: WorkflowApiService, useValue: workflowApi },
      ],
    });
    const fixture = TestBed.createComponent(AdminWorkflowsComponent);
    fixture.detectChanges();
    const selectDepartment = (id = '5') => {
      const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
      select.value = id;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
    };
    return { fixture, departmentApi, workflowApi, selectDepartment };
  }

  it('loads an existing backend workflow and displays its fixed Manager then Admin stages', () => {
    const { fixture, workflowApi, selectDepartment } = setup();
    selectDepartment();
    expect(workflowApi.getForDepartment).toHaveBeenCalledWith(5);
    expect(fixture.nativeElement.textContent).toContain('Operations');
    expect(fixture.nativeElement.textContent).toContain('Manager review');
    expect(fixture.nativeElement.textContent).toContain('Admin final review');
    expect(fixture.nativeElement.textContent).toContain('Version 2');
  });

  it('treats only a backend 404 as an unconfigured workflow and creates with the supported DTO fields', () => {
    const create = vi.fn(() => of(definition));
    const { fixture, workflowApi, selectDepartment } = setup(
      vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
      create,
    );
    selectDepartment();
    expect(fixture.nativeElement.textContent).toContain('No workflow definition was returned');
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(workflowApi.createOrReplace).toHaveBeenCalledWith({
      departmentId: 5,
      active: true,
      stages: [
        { stepOrder: 1, stage: 'MANAGER' },
        { stepOrder: 2, stage: 'ADMIN' },
      ],
    });
    expect(fixture.nativeElement.textContent).toContain('Workflow configuration saved');
  });

  it('keeps authorization failures visible instead of showing a create form', () => {
    const { fixture, selectDepartment } = setup(
      vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403 }))),
    );
    selectDepartment();
    expect(fixture.nativeElement.textContent).toContain('You do not have permission');
    expect(fixture.nativeElement.textContent).not.toContain('Create workflow');
  });

  it('prevents a duplicate save while the backend request is pending', () => {
    const pending = new Subject<typeof definition>();
    const create = vi.fn(() => pending.asObservable());
    const { fixture, selectDepartment } = setup(
      vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
      create,
    );
    selectDepartment();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(create).toHaveBeenCalledTimes(1);
    pending.next(definition);
    pending.complete();
  });
});
