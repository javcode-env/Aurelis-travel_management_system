import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { DepartmentRequest, DepartmentResponse } from '../../shared/models/department.model';

@Component({
  selector: 'app-admin-department-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <a class="admin-back-link" routerLink="/app/admin/departments">← Back to departments</a>
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration · Departments</p>
          <h1>{{ departmentId === null ? 'Create department' : 'Department details' }}</h1>
          <p>Department creation and updates are handled by the Admin department API.</p>
        </div>
      </header>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }
      @if (success(); as message) {
        <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
      }
      @if (loading()) {
        <p class="admin-state" role="status">
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading department…
        </p>
      } @else {
        <form
          class="admin-form admin-panel aurelis-glass"
          [formGroup]="form"
          (ngSubmit)="save()"
          novalidate
        >
          <div class="admin-form__grid">
            <label class="aurelis-field"
              ><span class="aurelis-label">Department code</span
              ><input
                class="aurelis-input"
                formControlName="code"
                maxlength="30"
                autocapitalize="characters"
                [attr.aria-invalid]="invalid('code')"
              /><small class="admin-help"
                >Use letters, digits, underscores, or hyphens. Example: PEOPLE_OPS.</small
              >
              @if (invalid('code')) {
                <small class="aurelis-field-error"
                  >Use 1–30 characters beginning with a letter or number.</small
                >
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Department name</span
              ><input
                class="aurelis-input"
                formControlName="name"
                maxlength="150"
                [attr.aria-invalid]="invalid('name')"
              />
              @if (invalid('name')) {
                <small class="aurelis-field-error"
                  >Enter a non-empty name of up to 150 characters.</small
                >
              }
            </label>
            @if (departmentId !== null) {
              <label class="admin-check"
                ><input type="checkbox" formControlName="active" /><span
                  >Department is active</span
                ></label
              >
            }
          </div>
          @if (departmentId !== null && department()?.managerUserId !== null) {
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong>Current department manager: User #{{ department()?.managerUserId }}</strong
              ><span
                >The API provides the manager ID but no manager-candidate list. Keep the current
                assignment or clear it below; the backend checks that a retained manager is
                active.</span
              >
            </div>
            <label class="admin-check"
              ><input
                type="checkbox"
                [checked]="clearManager()"
                (change)="setClearManager($event)"
              /><span>Clear current department manager</span></label
            >
          } @else {
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong>Department manager: Not assigned</strong
              ><span
                >No manager candidate lookup is exposed by the current API. New departments are
                created without a manager.</span
              >
            </div>
          }
          @if (createdDepartment(); as created) {
            <p class="admin-help">
              Department {{ created.code }} created.
              <a [routerLink]="['/app/admin/departments', created.id]">Open department</a>.
            </p>
          }
          <div class="admin-form__actions">
            <a routerLink="/app/admin/departments" class="aurelis-btn aurelis-btn--ghost">Cancel</a
            ><button
              type="submit"
              class="aurelis-btn aurelis-btn--primary"
              [disabled]="saving() || createdDepartment() !== null"
            >
              @if (saving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Saving…
              } @else {
                {{ departmentId === null ? 'Create department' : 'Save changes' }}
              }
            </button>
          </div>
        </form>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDepartmentFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DepartmentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly departmentId = Number(this.route.snapshot.paramMap.get('id')) || null;
  protected readonly department = signal<DepartmentResponse | null>(null);
  protected readonly createdDepartment = signal<DepartmentResponse | null>(null);
  protected readonly loading = signal(this.departmentId !== null);
  protected readonly saving = signal(false);
  protected readonly clearManager = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly form = this.fb.nonNullable.group({
    code: [
      '',
      [
        Validators.required,
        Validators.maxLength(30),
        Validators.pattern(/^[A-Za-z0-9][A-Za-z0-9_-]{0,29}$/),
      ],
    ],
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
    active: [true],
  });
  ngOnInit(): void {
    if (this.departmentId === null) return;
    this.api
      .getById(this.departmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (department) => {
          this.department.set(department);
          this.form.patchValue({
            code: department.code,
            name: department.name,
            active: department.active,
          });
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load this department.'));
          this.loading.set(false);
        },
      });
  }
  protected invalid(field: 'code' | 'name'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }
  protected setClearManager(event: Event): void {
    this.clearManager.set((event.target as HTMLInputElement).checked);
  }
  protected save(): void {
    if (this.saving() || this.createdDepartment() !== null) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const current = this.department();
    if (current?.active && !value.active && !globalThis.confirm('Deactivate this department?'))
      return;
    const request: DepartmentRequest = {
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      managerUserId: current && !this.clearManager() ? current.managerUserId : null,
      active: current ? value.active : true,
    };
    this.error.set(null);
    this.success.set(null);
    this.saving.set(true);
    const operation = current ? this.api.update(current.id, request) : this.api.create(request);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (department) => {
        this.department.set(department);
        this.clearManager.set(false);
        this.success.set(current ? 'Department details saved.' : 'Department created.');
        if (!current) this.createdDepartment.set(department);
        this.saving.set(false);
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, 'Unable to save this department.'));
        this.saving.set(false);
      },
    });
  }
}
