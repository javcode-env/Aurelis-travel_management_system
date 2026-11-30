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
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { DepartmentResponse } from '../../shared/models/department.model';
import { USER_ROLES, UserRole, isUserRole } from '../../shared/models/role.model';
import { UserResponse, UserUpdateRequest } from '../../shared/models/user.model';

@Component({
  selector: 'app-admin-user-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <a class="admin-back-link" routerLink="/app/admin/users">← Back to users</a>
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration · Users</p>
          <h1>{{ userId === null ? 'Provision employee' : 'User account details' }}</h1>
          <p>
            {{
              userId === null
                ? 'Create an employee account using the Admin provisioning endpoint.'
                : 'Review or update supported account fields.'
            }}
          </p>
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
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading account details…
        </p>
      } @else {
        <form
          class="admin-form admin-panel aurelis-glass"
          [formGroup]="form"
          (ngSubmit)="save()"
          novalidate
        >
          <div class="admin-form__grid">
            <label class="aurelis-field">
              <span class="aurelis-label">Full name</span>
              <input
                class="aurelis-input"
                formControlName="displayName"
                autocomplete="name"
                maxlength="150"
                [attr.aria-invalid]="hasError('displayName')"
              />
              @if (hasError('displayName')) {
                <small class="aurelis-field-error">Enter a name of up to 150 characters.</small>
              }
            </label>
            <label class="aurelis-field">
              <span class="aurelis-label">Email address</span>
              <input
                class="aurelis-input"
                type="email"
                formControlName="email"
                autocomplete="email"
                maxlength="254"
                [attr.aria-invalid]="hasError('email')"
              />
              @if (hasError('email')) {
                <small class="aurelis-field-error">Enter a valid email address.</small>
              }
            </label>
            @if (userId === null) {
              <label class="aurelis-field">
                <span class="aurelis-label">Initial password</span>
                <input
                  class="aurelis-input"
                  type="password"
                  formControlName="password"
                  autocomplete="new-password"
                />
                @if (hasError('password')) {
                  <small class="aurelis-field-error"
                    >Password is required by the provisioning API.</small
                  >
                }
                <small class="admin-help"
                  >The backend requires a non-empty password and defines no additional password
                  rule. It is sent only in the provisioning request.</small
                >
              </label>
            }
            <label class="aurelis-field">
              <span class="aurelis-label">Department</span>
              <select class="aurelis-input" formControlName="departmentId">
                <option value="">Unassigned</option>
                @for (department of departments(); track department.id) {
                  <option [value]="department.id">
                    {{ department.name }} · {{ department.code }}
                  </option>
                }
                @if (user() && !departmentIsAvailable()) {
                  <option [value]="user()?.departmentId">
                    Current department #{{ user()?.departmentId }} · inactive or outside active list
                  </option>
                }
              </select>
              @if (departmentError(); as message) {
                <small class="aurelis-field-error">{{ message }}</small>
              }
              @if (user() && !departmentIsAvailable()) {
                <small class="admin-help"
                  >Choose an active department or Unassigned before saving. The API rejects
                  assignment to an inactive department.</small
                >
              }
            </label>
            @if (userId !== null) {
              <label class="admin-check">
                <input type="checkbox" formControlName="active" />
                <span>Account is active</span>
              </label>
            }
          </div>

          @if (userId !== null) {
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong>The account's role list is not returned</strong>
              <span
                >The profile API does not return current roles. You can add a supported role below;
                assignments are additive, and this page cannot display or remove existing
                roles.</span
              >
            </div>
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong
                >Reporting manager:
                {{
                  user()?.managerUserId === null ? 'Not assigned' : 'User #' + user()?.managerUserId
                }}</strong
              >
              <span
                >The backend requires an active MANAGER in the same department. No manager-candidate
                endpoint is available. This form can retain the current manager or clear it;
                changing department clears the current assignment.</span
              >
            </div>
            @if (user()?.managerUserId !== null) {
              <label class="admin-check"
                ><input
                  type="checkbox"
                  [checked]="clearManager()"
                  (change)="setClearManager($event)"
                />
                <span>Clear current reporting manager</span></label
              >
            }
          } @else {
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong>This endpoint provisions Employee accounts only.</strong>
              <span
                >Roles are not client-selectable. No manager candidate lookup is exposed, so new
                employees are provisioned without a reporting manager.</span
              >
            </div>
          }

          <div class="admin-form__actions">
            <a routerLink="/app/admin/users" class="aurelis-btn aurelis-btn--ghost">Cancel</a>
            <button
              type="submit"
              class="aurelis-btn aurelis-btn--primary"
              [disabled]="saving() || createdUser() !== null"
            >
              @if (saving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Saving…
              } @else {
                {{ userId === null ? 'Provision employee' : 'Save changes' }}
              }
            </button>
          </div>
        </form>
      }

      @if (user(); as currentUser) {
        <section class="admin-panel aurelis-glass" aria-labelledby="role-assignment-title">
          <div class="admin-panel__heading">
            <div>
              <p class="admin-page__eyebrow">Account access</p>
              <h2 id="role-assignment-title">Add a role</h2>
              <p>Existing roles are retained. Repeating an assignment is safe and idempotent.</p>
            </div>
          </div>

          @if (roleError(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          }
          @if (roleFeedback(); as message) {
            <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
          }

          <div class="admin-form__grid">
            <label class="aurelis-field">
              <span class="aurelis-label">Role to add</span>
              <select
                class="aurelis-input"
                aria-label="Role to add"
                [value]="selectedRole()"
                (change)="setSelectedRole($event)"
              >
                <option value="">Choose a role</option>
                @for (role of roleOptions; track role) {
                  <option [value]="role">{{ role }}</option>
                }
              </select>
            </label>
            <div class="admin-scope-note aurelis-glass-subtle">
              <strong>Backend eligibility</strong>
              <span>
                Role assignment is allowed only for an active account. MANAGER also requires an
                active department. The API remains authoritative and may reject the request.
              </span>
            </div>
          </div>

          @if (selectedRole() === 'MANAGER' && !managerRoleEligible()) {
            <div class="aurelis-alert aurelis-alert--info" role="status">
              Assign this account to an active department before granting MANAGER.
            </div>
          }
          @if (!currentUser.active) {
            <div class="aurelis-alert aurelis-alert--info" role="status">
              Inactive accounts cannot receive role assignments.
            </div>
          }

          <div class="admin-form__actions">
            <button
              type="button"
              class="aurelis-btn aurelis-btn--primary"
              [disabled]="!canAssignRole()"
              (click)="assignRole()"
            >
              @if (roleSaving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Assigning…
              } @else {
                Add role
              }
            </button>
          </div>
        </section>
      }

      @if (createdUser(); as created) {
        <aside class="admin-panel aurelis-glass">
          <h2>Employee account created</h2>
          <p>{{ created.displayName }} · {{ created.email }} · ID {{ created.id }}</p>
          <a [routerLink]="['/app/admin/users', created.id]" class="aurelis-btn aurelis-btn--ghost"
            >View account</a
          >
        </aside>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUserFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly usersApi = inject(UserApiService);
  private readonly departmentsApi = inject(DepartmentApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly userId = Number(this.route.snapshot.paramMap.get('id')) || null;
  protected readonly user = signal<UserResponse | null>(null);
  protected readonly createdUser = signal<UserResponse | null>(null);
  protected readonly departments = signal<DepartmentResponse[]>([]);
  protected readonly loading = signal(this.userId !== null);
  protected readonly saving = signal(false);
  protected readonly roleSaving = signal(false);
  protected readonly clearManager = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly roleError = signal<string | null>(null);
  protected readonly roleFeedback = signal<string | null>(null);
  protected readonly departmentError = signal<string | null>(null);
  protected readonly roleOptions = USER_ROLES;
  protected readonly selectedRole = signal<UserRole | ''>('');
  protected readonly form = this.fb.nonNullable.group({
    displayName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', Validators.required],
    departmentId: [''],
    active: [true],
  });

  ngOnInit(): void {
    if (this.userId !== null) this.form.controls.password.clearValidators();
    this.form.controls.password.updateValueAndValidity({ emitEvent: false });
    this.departmentsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.departments.set(response.items),
        error: (error: unknown) =>
          this.departmentError.set(apiErrorMessage(error, 'Unable to load active departments.')),
      });
    if (this.userId !== null) {
      this.usersApi
        .getById(this.userId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (user) => {
            this.user.set(user);
            this.form.patchValue({
              displayName: user.displayName,
              email: user.email,
              departmentId: user.departmentId === null ? '' : String(user.departmentId),
              active: user.active,
            });
            this.loading.set(false);
          },
          error: (error: unknown) => {
            this.error.set(apiErrorMessage(error, 'Unable to load this account.'));
            this.loading.set(false);
          },
        });
    }
  }

  protected hasError(field: 'displayName' | 'email' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  protected departmentIsAvailable(): boolean {
    const id = this.user()?.departmentId;
    return (
      id === null ||
      id === undefined ||
      this.departments().some((department) => department.id === id)
    );
  }

  protected setClearManager(event: Event): void {
    this.clearManager.set((event.target as HTMLInputElement).checked);
  }

  protected setSelectedRole(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedRole.set(isUserRole(value) ? value : '');
    this.roleError.set(null);
    this.roleFeedback.set(null);
  }

  protected managerRoleEligible(): boolean {
    const current = this.user();
    return (
      current?.departmentId !== null &&
      current?.departmentId !== undefined &&
      this.departmentIsAvailable()
    );
  }

  protected canAssignRole(): boolean {
    const current = this.user();
    const role = this.selectedRole();
    return (
      !!current?.active &&
      role !== '' &&
      !this.roleSaving() &&
      (role !== 'MANAGER' || this.managerRoleEligible())
    );
  }

  protected assignRole(): void {
    const current = this.user();
    const role = this.selectedRole();
    if (!current || !this.canAssignRole() || role === '') return;
    if (
      role === 'ADMIN' &&
      !globalThis.confirm(
        `Grant ADMIN access to ${current.displayName}? This adds administrative permissions.`,
      )
    )
      return;

    this.roleError.set(null);
    this.roleFeedback.set(null);
    this.roleSaving.set(true);
    this.usersApi
      .assignRole(current.id, role)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.roleFeedback.set(
            `${role} role assignment succeeded. Existing assignments are retained; the API does not return the complete role list.`,
          );
          this.roleSaving.set(false);
        },
        error: (error: unknown) => {
          this.roleError.set(apiErrorMessage(error, 'Unable to assign this role.'));
          this.roleSaving.set(false);
        },
      });
  }

  protected save(): void {
    if (this.saving() || this.createdUser() !== null) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const departmentId = value.departmentId === '' ? null : Number(value.departmentId);
    const current = this.user();
    if (
      current?.active &&
      !value.active &&
      !globalThis.confirm('Deactivate this employee account?')
    )
      return;
    this.error.set(null);
    this.success.set(null);
    this.saving.set(true);

    if (current) {
      const request: UserUpdateRequest = {
        email: value.email.trim(),
        displayName: value.displayName.trim(),
        departmentId,
        managerUserId:
          departmentId === current.departmentId && !this.clearManager()
            ? current.managerUserId
            : null,
        active: value.active,
      };
      this.usersApi
        .updateAdministration(current.id, request)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (updated) => {
            this.user.set(updated);
            this.clearManager.set(false);
            this.success.set('Account details saved.');
            this.saving.set(false);
          },
          error: (error: unknown) => {
            this.error.set(apiErrorMessage(error, 'Unable to update this employee.'));
            this.saving.set(false);
          },
        });
      return;
    }

    const password = value.password;
    this.usersApi
      .create({
        email: value.email.trim(),
        displayName: value.displayName.trim(),
        password,
        departmentId,
        managerUserId: null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.form.controls.password.reset('');
          this.createdUser.set(created);
          this.success.set('Employee account provisioned successfully.');
          this.saving.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to provision this employee.'));
          this.saving.set(false);
        },
      });
  }
}
