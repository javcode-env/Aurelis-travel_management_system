import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { WorkflowApiService } from '../../core/services/workflow-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { DepartmentResponse } from '../../shared/models/department.model';
import { WorkflowDefinitionResponse, WorkflowStageInput } from '../../shared/models/workflow.model';

const TRAVEL_APPROVAL_STAGES: readonly WorkflowStageInput[] = [
  { stepOrder: 1, stage: 'MANAGER' },
  { stepOrder: 2, stage: 'ADMIN' },
];

@Component({
  selector: 'app-admin-workflows',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  template: `
    <section class="workflow-page">
      <header class="workflow-page__header">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Travel approval workflows</h1>
          <p>Review or configure the existing approval path for an active department.</p>
        </div>
        <button
          class="aurelis-btn aurelis-btn--ghost"
          type="button"
          (click)="loadDepartments()"
          [disabled]="departmentsLoading()"
        >
          Refresh departments
        </button>
      </header>

      @if (departmentError(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">
          {{ message }}
          <button class="inline-action" type="button" (click)="loadDepartments()">Retry</button>
        </div>
      }

      <section class="selector-card aurelis-card">
        <div class="selector-copy">
          <h2>Choose a department</h2>
          <p>Only active departments returned by the department API are available here.</p>
        </div>
        <label class="aurelis-field department-field">
          <span class="aurelis-label">Department</span>
          <select
            class="aurelis-input"
            [value]="selectedDepartmentId() ?? ''"
            (change)="selectDepartment($event)"
            [disabled]="departmentsLoading() || saving() || !departments()?.items?.length"
          >
            <option value="">Select an active department</option>
            @for (department of departments()?.items ?? []; track department.id) {
              <option [value]="department.id">{{ department.name }} · {{ department.code }}</option>
            }
          </select>
        </label>
        @if (departments(); as response) {
          @if (response.totalPages > 1) {
            <div class="department-paging" aria-label="Department pages">
              <button
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                type="button"
                (click)="loadDepartments(response.page - 1)"
                [disabled]="response.page <= 0 || departmentsLoading() || saving()"
              >
                Previous
              </button>
              <span>Page {{ response.page + 1 }} of {{ response.totalPages }}</span>
              <button
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                type="button"
                (click)="loadDepartments(response.page + 1)"
                [disabled]="
                  response.page + 1 >= response.totalPages || departmentsLoading() || saving()
                "
              >
                Next
              </button>
            </div>
          }
        }
      </section>

      @if (selectedDepartmentId() !== null) {
        @if (definitionError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">
            {{ message }}
            <button class="inline-action" type="button" (click)="loadDefinition()">Retry</button>
          </div>
        }

        @if (definitionLoading()) {
          <section class="workflow-card aurelis-card" role="status">
            <span class="aurelis-spinner" aria-hidden="true"></span> Loading workflow configuration…
          </section>
        } @else if (!definitionError()) {
          <section class="workflow-card aurelis-card">
            <div class="workflow-card__heading">
              <div>
                <p class="eyebrow">Approval path</p>
                <h2>{{ selectedDepartmentName() }}</h2>
              </div>
              @if (definition(); as current) {
                <span class="status" [class.status--inactive]="!current.active">{{
                  current.active ? 'Active' : 'Inactive'
                }}</span>
              } @else {
                <span class="status status--new">Not configured</span>
              }
            </div>

            @if (definition(); as current) {
              <p class="version-copy">
                Version {{ current.version }} · Updated {{ current.updatedAt | date: 'medium' }}
              </p>
            } @else {
              <p class="version-copy">
                No workflow definition was returned for this department. Save to create its
                workflow.
              </p>
            }

            <ol class="stage-list" aria-label="Travel approval stages">
              <li>
                <span class="stage-number">01</span
                ><span
                  ><strong>Manager review</strong
                  ><small>Assigned team Manager decision</small></span
                ><span class="stage-role">MANAGER</span>
              </li>
              <li>
                <span class="stage-number">02</span
                ><span
                  ><strong>Admin final review</strong
                  ><small>Final decision after Manager approval</small></span
                ><span class="stage-role">ADMIN</span>
              </li>
            </ol>

            <form class="workflow-form" [formGroup]="form" (ngSubmit)="save()">
              <label class="active-toggle"
                ><input type="checkbox" formControlName="active" /><span
                  ><strong>Workflow active</strong
                  ><small
                    >Inactive configuration remains stored but is not marked active.</small
                  ></span
                ></label
              >
              @if (success(); as message) {
                <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div>
              }
              @if (saveError(); as message) {
                <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
              }
              <div class="actions">
                <button
                  class="aurelis-btn aurelis-btn--primary"
                  type="submit"
                  [disabled]="saving() || selectedDepartmentId() === null"
                >
                  @if (saving()) {
                    <span class="aurelis-spinner" aria-hidden="true"></span> Saving…
                  } @else {
                    {{ definition() ? 'Save workflow' : 'Create workflow' }}
                  }
                </button>
              </div>
            </form>
          </section>
        }
      } @else if (
        !departmentsLoading() && !departmentError() && departments()?.items?.length === 0
      ) {
        <section class="empty-state aurelis-card">
          <h2>No active departments</h2>
          <p>Create or activate a department before configuring its workflow.</p>
        </section>
      }
      <aside class="scope-note aurelis-glass-subtle">
        The backend accepts exactly two ordered stages: MANAGER, then ADMIN. This page keeps that
        sequence fixed and submits only the supported department, active flag, and stage fields.
        Backend authorization and workflow validation remain authoritative.
      </aside>
    </section>
  `,
  styles: [
    `
      .workflow-page {
        display: grid;
        gap: var(--space-5);
        max-width: 74rem;
      }
      .workflow-page__header,
      .workflow-card__heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--space-4);
      }
      h1 {
        margin: 0;
        color: var(--text-primary);
        font-size: clamp(1.6rem, 3vw, var(--text-2xl));
      }
      h2 {
        margin: 0;
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      .eyebrow {
        margin: 0 0 var(--space-1);
        color: var(--brand-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .workflow-page__header p:last-child,
      .selector-copy p,
      .version-copy,
      .stage-list small,
      .active-toggle small,
      .scope-note,
      .empty-state p {
        margin: var(--space-2) 0 0;
        color: var(--text-secondary);
        font-size: var(--text-sm);
        line-height: 1.5;
      }
      .selector-card,
      .workflow-card {
        min-width: 0;
        padding: var(--space-5);
        border-radius: var(--radius-xl);
      }
      .selector-card {
        display: grid;
        grid-template-columns: minmax(13rem, 1fr) minmax(16rem, 1.2fr) auto;
        align-items: end;
        gap: var(--space-4);
      }
      .selector-copy p {
        max-width: 32rem;
      }
      .department-field {
        min-width: 0;
      }
      .department-paging {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        color: var(--text-muted);
        font-size: var(--text-xs);
      }
      .workflow-card__heading {
        align-items: center;
      }
      .status {
        display: inline-flex;
        padding: 0.38rem 0.7rem;
        border: 1px solid var(--glass-border-strong);
        border-radius: var(--radius-pill);
        color: var(--brand-primary);
        font-size: var(--text-xs);
        font-weight: 700;
      }
      .status--inactive,
      .status--new {
        color: var(--text-secondary);
      }
      .version-copy {
        margin-top: var(--space-2);
      }
      .stage-list {
        display: grid;
        gap: var(--space-3);
        margin: var(--space-5) 0;
        padding: 0;
        list-style: none;
      }
      .stage-list li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: var(--space-3);
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
        background: var(--glass-bg);
      }
      .stage-number {
        display: grid;
        place-items: center;
        width: 2.25rem;
        height: 2.25rem;
        border-radius: 50%;
        background: var(--glass-bg-elevated);
        color: var(--brand-primary);
        font-size: var(--text-xs);
        font-weight: 700;
      }
      .stage-list strong,
      .stage-list small,
      .active-toggle strong,
      .active-toggle small {
        display: block;
      }
      .stage-list small,
      .active-toggle small {
        margin-top: 0.2rem;
        color: var(--text-muted);
      }
      .stage-role {
        color: var(--text-muted);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.05em;
      }
      .workflow-form {
        display: grid;
        gap: var(--space-4);
        padding-top: var(--space-4);
        border-top: 1px solid var(--glass-border);
      }
      .active-toggle {
        display: flex;
        align-items: flex-start;
        gap: 0.7rem;
        color: var(--text-primary);
        font-size: var(--text-sm);
        cursor: pointer;
      }
      .active-toggle input {
        width: 1rem;
        height: 1rem;
        margin: 0.15rem 0 0;
        accent-color: var(--brand-primary);
      }
      .actions {
        display: flex;
        justify-content: flex-end;
      }
      .scope-note {
        padding: var(--space-4);
        border-radius: var(--radius-lg);
      }
      .empty-state {
        padding: var(--space-6);
        border-radius: var(--radius-xl);
        text-align: center;
      }
      .empty-state p {
        margin-bottom: 0;
      }
      .inline-action {
        margin-left: 0.5rem;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }
      @media (max-width: 760px) {
        .workflow-page__header {
          flex-direction: column;
          align-items: stretch;
        }
        .selector-card {
          grid-template-columns: 1fr;
          align-items: stretch;
        }
        .department-paging {
          justify-content: space-between;
        }
      }
      @media (max-width: 480px) {
        .workflow-card,
        .selector-card {
          padding: var(--space-4);
        }
        .stage-list li {
          grid-template-columns: auto minmax(0, 1fr);
        }
        .stage-role {
          grid-column: 2;
        }
        .workflow-card__heading {
          align-items: flex-start;
          flex-direction: column;
        }
        .actions .aurelis-btn {
          width: 100%;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminWorkflowsComponent implements OnInit {
  private readonly departmentApi = inject(DepartmentApiService);
  private readonly workflowApi = inject(WorkflowApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly departments = signal<PageResponse<DepartmentResponse> | null>(null);
  protected readonly selectedDepartmentId = signal<number | null>(null);
  protected readonly definition = signal<WorkflowDefinitionResponse | null>(null);
  protected readonly departmentsLoading = signal(true);
  protected readonly definitionLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly departmentError = signal<string | null>(null);
  protected readonly definitionError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly form = this.fb.nonNullable.group({ active: true });
  private definitionRequestId = 0;

  ngOnInit(): void {
    this.loadDepartments(0);
  }

  protected loadDepartments(page = this.departments()?.page ?? 0): void {
    const currentPage = this.departments()?.page;
    if (currentPage !== undefined && currentPage !== page) {
      this.definitionRequestId++;
      this.selectedDepartmentId.set(null);
      this.definition.set(null);
      this.definitionError.set(null);
      this.success.set(null);
    }
    this.departmentsLoading.set(true);
    this.departmentError.set(null);
    this.departmentApi
      .list(page, 100)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.departments.set(response);
          this.departmentsLoading.set(false);
        },
        error: (error: unknown) => {
          this.departmentError.set(apiErrorMessage(error, 'Unable to load active departments.'));
          this.departmentsLoading.set(false);
        },
      });
  }

  protected selectDepartment(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const id = value === '' ? null : Number(value);
    this.definitionRequestId++;
    this.selectedDepartmentId.set(id !== null && Number.isInteger(id) && id > 0 ? id : null);
    this.definition.set(null);
    this.definitionError.set(null);
    this.saveError.set(null);
    this.success.set(null);
    this.form.controls.active.setValue(true);
    if (this.selectedDepartmentId() !== null) this.loadDefinition();
  }

  protected selectedDepartmentName(): string {
    return (
      this.departments()?.items.find((department) => department.id === this.selectedDepartmentId())
        ?.name ?? `Department #${this.selectedDepartmentId()}`
    );
  }

  protected loadDefinition(): void {
    const departmentId = this.selectedDepartmentId();
    if (departmentId === null) return;
    const requestId = ++this.definitionRequestId;
    this.definitionLoading.set(true);
    this.definitionError.set(null);
    this.success.set(null);
    this.workflowApi
      .getForDepartment(departmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.definitionRequestId) return;
          this.definition.set(response);
          this.form.controls.active.setValue(Boolean(response.active));
          this.definitionLoading.set(false);
        },
        error: (error: unknown) => {
          if (requestId !== this.definitionRequestId) return;
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.definition.set(null);
            this.form.controls.active.setValue(true);
            this.definitionLoading.set(false);
            return;
          }
          this.definitionError.set(
            apiErrorMessage(error, 'Unable to load this department workflow.'),
          );
          this.definitionLoading.set(false);
        },
      });
  }

  protected save(): void {
    const departmentId = this.selectedDepartmentId();
    if (departmentId === null || this.saving()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.success.set(null);
    this.workflowApi
      .createOrReplace({
        departmentId,
        active: this.form.controls.active.value,
        stages: TRAVEL_APPROVAL_STAGES.map((stage) => ({ ...stage })),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.definition.set(response);
          this.form.controls.active.setValue(Boolean(response.active));
          this.success.set('Workflow configuration saved.');
          this.saving.set(false);
        },
        error: (error: unknown) => {
          this.saveError.set(apiErrorMessage(error, 'Unable to save this workflow configuration.'));
          this.saving.set(false);
        },
      });
  }
}
