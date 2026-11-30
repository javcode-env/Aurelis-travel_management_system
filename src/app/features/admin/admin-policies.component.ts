import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { DepartmentResponse } from '../../shared/models/department.model';
import { ExpensePolicyResponse } from '../../shared/models/expense.model';

@Component({
  selector: 'app-admin-policies',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      @if (creating) {
        <a class="admin-back-link" routerLink="/app/admin/policies">← Back to expense policies</a>
      }
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration</p>
          <h1>{{ creating ? 'Create expense policy' : 'Expense policies' }}</h1>
          <p>
            {{
              creating
                ? 'Create a global policy or scope it to one active department.'
                : 'Policy scope and status reflect the Admin policy API.'
            }}
          </p>
        </div>
        @if (!creating) {
          <a routerLink="/app/admin/policies/create" class="aurelis-btn aurelis-btn--primary"
            >Create policy</a
          >
        }
      </header>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">
          {{ message }}
          @if (!creating) {
            <button type="button" class="admin-inline-button" (click)="loadPolicies()">
              Retry
            </button>
          }
        </div>
      }

      @if (creating) {
        <form
          class="admin-form admin-panel aurelis-glass"
          [formGroup]="form"
          (ngSubmit)="createPolicy()"
          novalidate
        >
          <label class="aurelis-field"
            ><span class="aurelis-label">Policy name</span
            ><input
              class="aurelis-input"
              formControlName="name"
              maxlength="150"
              [attr.aria-invalid]="invalidName()"
            />
            @if (invalidName()) {
              <small class="aurelis-field-error"
                >Enter a non-empty name of up to 150 characters.</small
              >
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Scope</span
            ><select class="aurelis-input" formControlName="departmentId">
              <option value="">Global</option>
              @for (department of departments(); track department.id) {
                <option [value]="department.id">
                  {{ department.name }} · {{ department.code }}
                </option>
              }</select
            ><small class="admin-help"
              >Scope is fixed when the policy is created. Only active departments returned by the
              department API are listed.</small
            ></label
          >
          @if (departmentError(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          }
          <div class="admin-form__actions">
            <a routerLink="/app/admin/policies" class="aurelis-btn aurelis-btn--ghost">Cancel</a
            ><button
              class="aurelis-btn aurelis-btn--primary"
              type="submit"
              [disabled]="saving() || createdPolicy() !== null"
            >
              @if (saving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Creating…
              } @else {
                Create policy
              }
            </button>
          </div>
        </form>
        @if (createdPolicy(); as created) {
          <div class="aurelis-alert aurelis-alert--info" role="status">
            Policy created.
            <a [routerLink]="['/app/admin/policies', created.id]">Open {{ created.name }}</a>
          </div>
        }
      } @else {
        <div class="admin-panel aurelis-glass">
          @if (loading()) {
            <p class="admin-state" role="status">
              <span class="aurelis-spinner" aria-hidden="true"></span> Loading expense policies…
            </p>
          } @else if (page()?.items?.length === 0) {
            <p class="admin-state">No expense policies were returned.</p>
          } @else if (page(); as response) {
            <div class="admin-table-wrap">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Policy</th>
                    <th>Scope</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (policy of response.items; track policy.id) {
                    <tr>
                      <td>
                        <a
                          class="admin-table__primary"
                          [routerLink]="['/app/admin/policies', policy.id]"
                          >{{ policy.name }}</a
                        ><small>ID {{ policy.id }}</small>
                      </td>
                      <td>
                        {{
                          policy.departmentId === null
                            ? 'Global'
                            : policy.departmentName || 'Department #' + policy.departmentId
                        }}
                      </td>
                      <td>
                        <span
                          class="admin-status"
                          [class.admin-status--active]="policy.active"
                          [class.admin-status--inactive]="!policy.active"
                          >{{ policy.active ? 'Active' : 'Inactive' }}</span
                        >
                      </td>
                      <td>{{ policy.updatedAt | date: 'mediumDate' }}</td>
                      <td>
                        <a
                          class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                          [routerLink]="['/app/admin/policies', policy.id]"
                          >Manage</a
                        >
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="admin-pagination">
              <p>{{ response.totalElements }} policies in the returned page set</p>
              <div>
                <button
                  type="button"
                  class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                  (click)="loadPolicies(response.page - 1)"
                  [disabled]="response.page <= 0 || loading()"
                >
                  Previous</button
                ><span>Page {{ response.page + 1 }} of {{ maxPages(response) }}</span
                ><button
                  type="button"
                  class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                  (click)="loadPolicies(response.page + 1)"
                  [disabled]="response.page + 1 >= response.totalPages || loading()"
                >
                  Next
                </button>
              </div>
            </div>
          }
        </div>
        <aside class="admin-scope-note aurelis-glass-subtle">
          A policy’s global or department scope cannot be changed after creation. Active state
          reflects the policy response; review version history for individual effective dates and
          rules.
        </aside>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPoliciesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly policyApi = inject(ExpensePolicyApiService);
  private readonly departmentApi = inject(DepartmentApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly creating = this.route.snapshot.routeConfig?.path === 'policies/create';
  protected readonly page = signal<PageResponse<ExpensePolicyResponse> | null>(null);
  protected readonly departments = signal<DepartmentResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly departmentError = signal<string | null>(null);
  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
    departmentId: [''],
  });

  ngOnInit(): void {
    if (this.creating) {
      this.loading.set(false);
      this.departmentApi
        .list()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (page) => this.departments.set(page.items),
          error: (error: unknown) =>
            this.departmentError.set(apiErrorMessage(error, 'Unable to load active departments.')),
        });
      return;
    }
    this.loadPolicies(0);
  }
  protected invalidName(): boolean {
    const control = this.form.controls.name;
    return control.invalid && (control.touched || control.dirty);
  }
  protected maxPages(page: PageResponse<ExpensePolicyResponse>): number {
    return Math.max(page.totalPages, 1);
  }
  protected loadPolicies(page = this.page()?.page ?? 0): void {
    this.loading.set(true);
    this.error.set(null);
    this.policyApi
      .listAdminPolicies(page, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.page.set(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load expense policies.'));
          this.loading.set(false);
        },
      });
  }
  protected createPolicy(): void {
    if (this.saving() || this.createdPolicy() !== null) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.error.set(null);
    this.saving.set(true);
    this.policyApi
      .createAdminPolicy({
        name: value.name.trim(),
        departmentId: value.departmentId === '' ? null : Number(value.departmentId),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (policy) => {
          this.saving.set(false);
          this.createdPolicy.set(policy);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to create this expense policy.'));
          this.saving.set(false);
        },
      });
  }
  protected readonly createdPolicy = signal<ExpensePolicyResponse | null>(null);
}
