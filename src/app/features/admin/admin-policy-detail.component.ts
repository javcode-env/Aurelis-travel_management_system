import { DatePipe, DecimalPipe } from '@angular/common';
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
import { forkJoin } from 'rxjs';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import {
  ExpensePolicyResponse,
  ExpensePolicyVersionResponse,
} from '../../shared/models/expense.model';

@Component({
  selector: 'app-admin-policy-detail',
  standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <a class="admin-back-link" routerLink="/app/admin/policies">← Back to expense policies</a>
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration · Expense policies</p>
          <h1>{{ policy()?.name ?? 'Policy details' }}</h1>
          <p>Review the policy scope and its immutable version history.</p>
        </div>
        @if (policy()) {
          <a
            [routerLink]="['/app/admin/policies', policy()?.id, 'versions', 'new']"
            class="aurelis-btn aurelis-btn--primary"
            >Create draft version</a
          >
        }
      </header>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">
          {{ message }}
          <button type="button" class="admin-inline-button" (click)="load()">Retry</button>
        </div>
      }
      @if (success(); as message) {
        <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
      }
      @if (loading()) {
        <p class="admin-state" role="status">
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading policy and version
          history…
        </p>
      } @else if (policy(); as current) {
        <section class="admin-panel aurelis-glass">
          <div class="admin-panel__heading">
            <div>
              <h2>Policy details</h2>
              <p>{{ current.scopeKey }}</p>
            </div>
            <span
              class="admin-status"
              [class.admin-status--active]="current.active"
              [class.admin-status--inactive]="!current.active"
              >{{ current.active ? 'Active' : 'Inactive' }}</span
            >
          </div>
          <dl class="admin-facts">
            <div>
              <dt>Scope</dt>
              <dd>
                {{
                  current.departmentId === null
                    ? 'Global'
                    : current.departmentName || 'Department #' + current.departmentId
                }}
              </dd>
            </div>
            <div>
              <dt>Policy ID</dt>
              <dd>{{ current.id }}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{{ current.createdAt | date: 'medium' }}</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{{ current.updatedAt | date: 'medium' }}</dd>
            </div>
          </dl>
          <form class="admin-inline-form" [formGroup]="nameForm" (ngSubmit)="saveName()">
            <label class="aurelis-field"
              ><span class="aurelis-label">Policy name</span
              ><input class="aurelis-input" formControlName="name" maxlength="150" /></label
            ><button
              class="aurelis-btn aurelis-btn--ghost"
              type="submit"
              [disabled]="savingName() || nameForm.invalid"
            >
              {{ savingName() ? 'Saving…' : 'Update name' }}
            </button>
          </form>
          <p class="admin-help">
            Policy scope is immutable after creation. The update operation changes only the name.
          </p>
        </section>

        <section class="admin-panel aurelis-glass">
          <div class="admin-panel__heading">
            <div>
              <h2>Version history</h2>
              <p>Versions are shown in the order returned by the backend.</p>
            </div>
          </div>
          @if (versions().length === 0) {
            <p class="admin-state">
              No policy versions exist yet. Create a draft to configure rules and effective dates.
            </p>
          }
          <div class="admin-version-list">
            @for (version of versions(); track version.id) {
              <article class="admin-version-card">
                <div class="admin-panel__heading">
                  <div>
                    <h3>Revision {{ version.revision }}</h3>
                    <p>
                      Version ID {{ version.id }} · Created
                      {{ version.createdAt | date: 'mediumDate' }}
                    </p>
                  </div>
                  <span
                    class="admin-status"
                    [class.admin-status--active]="version.status === 'ACTIVE'"
                    [class.admin-status--draft]="version.status === 'DRAFT'"
                    >{{ version.status }}</span
                  >
                </div>
                <dl class="admin-facts">
                  <div>
                    <dt>Effective from</dt>
                    <dd>{{ version.effectiveFrom | date: 'mediumDate' }}</dd>
                  </div>
                  <div>
                    <dt>Effective to</dt>
                    <dd>
                      {{
                        version.effectiveTo
                          ? (version.effectiveTo | date: 'mediumDate')
                          : 'No end date'
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>Published</dt>
                    <dd>
                      {{
                        version.publishedAt
                          ? (version.publishedAt | date: 'medium')
                          : 'Not published'
                      }}
                    </dd>
                  </div>
                  <div>
                    <dt>Rules</dt>
                    <dd>{{ version.rules.length }}</dd>
                  </div>
                </dl>
                <div class="admin-table-wrap">
                  <table class="admin-table admin-table--compact">
                    <thead>
                      <tr>
                        <th>Rule</th>
                        <th>Type</th>
                        <th>Category</th>
                        <th>Limit</th>
                        <th>Enforcement</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (rule of version.rules; track rule.id) {
                        <tr>
                          <td>{{ rule.ruleCode }}</td>
                          <td>{{ rule.ruleType }}</td>
                          <td>{{ rule.category ?? 'Claim-wide' }}</td>
                          <td>
                            {{ rule.configuredAmount | number: '1.2-2' }} {{ rule.currency }} ·
                            {{ rule.limitScope }}
                          </td>
                          <td>{{ rule.enforcementLevel }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <div class="admin-form__actions">
                  @if (version.status === 'DRAFT') {
                    <a
                      class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                      [routerLink]="['/app/admin/policies', current.id, 'versions', version.id]"
                      >Edit draft</a
                    >
                  }
                  @if (version.status === 'ACTIVE') {
                    <button
                      type="button"
                      class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                      [disabled]="mutatingVersionId() !== null"
                      (click)="setActive(version, false)"
                    >
                      {{ mutatingVersionId() === version.id ? 'Updating…' : 'Deactivate' }}
                    </button>
                  }
                  @if (version.status === 'DRAFT' || version.status === 'INACTIVE') {
                    <button
                      type="button"
                      class="aurelis-btn aurelis-btn--primary aurelis-btn--small"
                      [disabled]="mutatingVersionId() !== null"
                      (click)="setActive(version, true)"
                    >
                      {{ mutatingVersionId() === version.id ? 'Updating…' : 'Activate' }}
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        </section>

        <aside class="admin-scope-note aurelis-glass-subtle">
          <strong>Policy selection</strong
          ><span
            >For a trip date, the backend uses an applicable active department policy version when
            available, then falls back to the applicable global version. The frontend does not
            evaluate or merge policy rules.</span
          >
        </aside>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPolicyDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ExpensePolicyApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly policyId = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly policy = signal<ExpensePolicyResponse | null>(null);
  protected readonly versions = signal<ExpensePolicyVersionResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly savingName = signal(false);
  protected readonly mutatingVersionId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly nameForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)]],
  });

  ngOnInit(): void {
    this.load();
  }
  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      policy: this.api.getAdminPolicy(this.policyId),
      versions: this.api.adminVersionHistory(this.policyId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ policy, versions }) => {
          this.policy.set(policy);
          this.versions.set(versions);
          this.nameForm.patchValue({ name: policy.name });
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load this expense policy.'));
          this.loading.set(false);
        },
      });
  }
  protected saveName(): void {
    const policy = this.policy();
    if (!policy || this.savingName() || this.nameForm.invalid) {
      this.nameForm.markAllAsTouched();
      return;
    }
    this.savingName.set(true);
    this.error.set(null);
    this.success.set(null);
    this.api
      .updateAdminPolicy(policy.id, { name: this.nameForm.controls.name.value.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.policy.set(updated);
          this.nameForm.patchValue({ name: updated.name });
          this.success.set('Policy name updated.');
          this.savingName.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to update the policy name.'));
          this.savingName.set(false);
        },
      });
  }
  protected setActive(version: ExpensePolicyVersionResponse, activate: boolean): void {
    const action = activate ? 'activate' : 'deactivate';
    const confirmation = activate
      ? `Activate revision ${version.revision}? The backend checks its effective dates, rules, and overlap with active versions.`
      : `Deactivate active revision ${version.revision}?`;
    if (this.mutatingVersionId() !== null || !globalThis.confirm(confirmation)) return;
    this.mutatingVersionId.set(version.id);
    this.error.set(null);
    this.success.set(null);
    const request = activate
      ? this.api.activateAdminVersion(this.policyId, version.id)
      : this.api.deactivateAdminVersion(this.policyId, version.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => {
        this.versions.update((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.success.set(`Revision ${updated.revision} ${action}d.`);
        this.mutatingVersionId.set(null);
        this.load();
      },
      error: (error: unknown) => {
        this.error.set(apiErrorMessage(error, `Unable to ${action} this policy version.`));
        this.mutatingVersionId.set(null);
      },
    });
  }
}
