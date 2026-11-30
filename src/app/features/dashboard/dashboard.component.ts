import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuditApiService } from '../../core/services/audit-api.service';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { FinanceApiService } from '../../core/services/finance-api.service';
import { PolicyApiService } from '../../core/services/policy-api.service';
import { ReportingApiService } from '../../core/services/reporting-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { AuditEventResponse } from '../../shared/models/audit.model';
import { DepartmentResponse } from '../../shared/models/department.model';
import {
  ReimbursementResponse,
  TravelAmendmentResponse,
} from '../../shared/models/dashboard.model';
import { ExpenseClaimResponse } from '../../shared/models/expense.model';
import { PageResponse } from '../../shared/models/api.model';
import { TravelPolicyResponse } from '../../shared/models/policy.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { ExpenseReportResponse, TravelReportResponse } from '../../shared/models/reporting.model';
import { UserResponse } from '../../shared/models/user.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, RouterLink],
  template: `
    <section class="dashboard-page">
      <header class="dashboard-page__header">
        <h1 class="dashboard-page__title">{{ dashboardTitle() }}</h1>
        @if (authFacade.currentUser(); as user) {
          <p class="dashboard-page__greeting">
            Signed in as <strong>{{ user.displayName }}</strong> ({{ user.email }})
          </p>
        }
        <p class="dashboard-page__context">{{ dashboardContext() }}</p>
        <nav class="dashboard-shortcuts" aria-label="Dashboard shortcuts">
          @if (hasRole('ADMIN')) {
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/admin/users">Users</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/travel-approvals">Travel approvals</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/admin-expenses">Expense oversight</a>
          } @else if (hasRole('MANAGER')) {
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/approvals">Team travel approvals</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/team-history">Team history</a>
          } @else if (hasRole('FINANCE')) {
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/expense-review">Expense review</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/finance-history">Decision history</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/reimbursements">Reimbursements</a>
          } @else {
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/travel-requests">My travel requests</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/expenses">Expenses</a>
            <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/reimbursements">Reimbursements</a>
          }
        </nav>
      </header>

      @if (profileError(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }

      @if (hasRole('EMPLOYEE')) {
        <section class="dashboard-page__section" aria-labelledby="employee-overview-heading">
          <h2 id="employee-overview-heading" class="dashboard-page__section-title">
            My expenses and reimbursements
          </h2>
          <div class="dashboard-role-grid">
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Expense claims</h3>
              @if (employeeClaims(); as claims) {
                <strong>{{ claims.totalElements }}</strong>
                <p>{{ claims.totalElements === 1 ? 'claim' : 'claims' }} in your account</p>
                @for (claim of claims.items; track claim.id) {
                  <div class="dashboard-role-card__row">
                    <span>Claim #{{ claim.id }} · {{ claim.status }}</span
                    ><span>{{ claim.currency }} {{ claim.totalAmount }}</span>
                  </div>
                }
                @if (!claims.totalElements) {
                  <p class="dashboard-page__empty">No expense claims are available.</p>
                }
              } @else if (roleError('employeeClaims'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading your claims...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Reimbursements</h3>
              @if (employeeReimbursements(); as records) {
                <strong>{{ records.totalElements }}</strong>
                <p>
                  {{ records.totalElements === 1 ? 'record' : 'records' }} returned by your
                  reimbursement history
                </p>
                @for (record of records.items; track record.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ record.reimbursementDate }} · Claim #{{ record.claimId }}</span
                    ><span>{{ record.amount | number: '1.2-2' }} · {{ record.reference }}</span>
                  </div>
                }
                @if (!records.totalElements) {
                  <p class="dashboard-page__empty">No reimbursement records are available.</p>
                }
              } @else if (roleError('employeeReimbursements'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading reimbursement history...</p>
              }
            </article>
          </div>
        </section>
      }

      @if (hasRole('MANAGER')) {
        <section class="dashboard-page__section" aria-labelledby="manager-overview-heading">
          <h2 id="manager-overview-heading" class="dashboard-page__section-title">
            Team approvals
          </h2>
          <div class="dashboard-role-grid">
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Travel approval queue</h3>
              @if (managerQueue(); as queue) {
                <strong>{{ queue.totalElements }}</strong>
                <p>requests assigned to your Manager queue</p>
                @for (request of queue.items; track request.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ request.destination }} · {{ request.status }}</span
                    ><span>{{ request.startDate }}</span>
                  </div>
                }
                @if (!queue.totalElements) {
                  <p class="dashboard-page__empty">No travel requests are awaiting your review.</p>
                }
              } @else if (roleError('managerQueue'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading travel queue...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Amendment queue</h3>
              @if (managerAmendments(); as queue) {
                <strong>{{ queue.items.length }}</strong>
                <p>amendments assigned to your Manager queue</p>
                @for (amendment of queue.items; track amendment.id) {
                  <div class="dashboard-role-card__row">
                    <span>Request #{{ amendment.travelRequestId }}</span
                    ><span>{{ amendment.status }}</span>
                  </div>
                }
                @if (!queue.items.length) {
                  <p class="dashboard-page__empty">No amendments are awaiting your review.</p>
                }
              } @else if (roleError('managerAmendments'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading amendment queue...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Manager history</h3>
              @if (managerHistory(); as history) {
                <strong>{{ history.totalElements }}</strong>
                <p>decisions in your history</p>
                @for (step of history.items; track step.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ step.stage }} · Request #{{ step.travelRequestId }}</span
                    ><span>{{ step.status }}</span>
                  </div>
                }
                @if (!history.totalElements) {
                  <p class="dashboard-page__empty">No Manager decisions are in your history.</p>
                }
              } @else if (roleError('managerHistory'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading decision history...</p>
              }
            </article>
          </div>
        </section>
      }

      @if (hasRole('FINANCE')) {
        <section class="dashboard-page__section" aria-labelledby="finance-overview-heading">
          <h2 id="finance-overview-heading" class="dashboard-page__section-title">
            Finance workspace
          </h2>
          <div class="dashboard-role-grid">
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Pending expense review</h3>
              @if (financeQueue(); as queue) {
                <strong>{{ queue.totalElements }}</strong>
                <p>claims returned in the Finance review queue</p>
                @for (claim of queue.items; track claim.id) {
                  <div class="dashboard-role-card__row">
                    <span>Claim #{{ claim.id }} · {{ claim.status }}</span
                    ><span>{{ claim.currency }} {{ claim.totalAmount }}</span>
                  </div>
                }
                @if (!queue.totalElements) {
                  <p class="dashboard-page__empty">No expense claims are awaiting review.</p>
                }
              } @else if (roleError('financeQueue'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading Finance queue...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Finance history</h3>
              @if (financeHistory(); as history) {
                <strong>{{ history.totalElements }}</strong>
                <p>expense decisions in history</p>
                @for (event of history.items; track event.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ event.eventType }} · Claim #{{ event.entityId }}</span
                    ><span>{{ event.occurredAt }}</span>
                  </div>
                }
                @if (!history.totalElements) {
                  <p class="dashboard-page__empty">No Finance decisions are in your history.</p>
                }
              } @else if (roleError('financeHistory'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading Finance history...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Reimbursements</h3>
              @if (financeReimbursements(); as records) {
                <strong>{{ records.totalElements }}</strong>
                <p>reimbursement records in Finance history</p>
                @for (record of records.items; track record.id) {
                  <div class="dashboard-role-card__row">
                    <span>Claim #{{ record.claimId }} · {{ record.reimbursementDate }}</span
                    ><span>{{ record.amount | number: '1.2-2' }} · {{ record.reference }}</span>
                  </div>
                }
                @if (!records.totalElements) {
                  <p class="dashboard-page__empty">No reimbursement records are available.</p>
                }
              } @else if (roleError('financeReimbursements'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading reimbursement history...</p>
              }
            </article>
          </div>
        </section>
      }

      @if (hasRole('ADMIN')) {
        <section class="dashboard-page__section" aria-labelledby="admin-overview-heading">
          <h2 id="admin-overview-heading" class="dashboard-page__section-title">
            Administration overview
          </h2>
          <div class="dashboard-role-grid">
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Final travel approvals</h3>
              @if (adminQueue(); as queue) {
                <strong>{{ queue.totalElements }}</strong>
                <p>requests in the Admin approval queue</p>
                @for (request of queue.items; track request.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ request.destination }} · {{ request.status }}</span
                    ><span>{{ request.startDate }}</span>
                  </div>
                }
                @if (!queue.totalElements) {
                  <p class="dashboard-page__empty">No travel requests are awaiting final review.</p>
                }
              } @else if (roleError('adminQueue'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading Admin approval queue...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Admin history</h3>
              @if (adminHistory(); as history) {
                <strong>{{ history.totalElements }}</strong>
                <p>decisions in your Admin approval history</p>
                @for (step of history.items; track step.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ step.stage }} · Request #{{ step.travelRequestId }}</span
                    ><span>{{ step.status }}</span>
                  </div>
                }
                @if (!history.totalElements) {
                  <p class="dashboard-page__empty">No Admin decisions are in your history.</p>
                }
              } @else if (roleError('adminHistory'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading Admin decision history...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Amendments</h3>
              @if (adminAmendments(); as queue) {
                <strong>{{ queue.items.length }}</strong>
                <p>amendments in the Admin approval queue</p>
                @for (amendment of queue.items; track amendment.id) {
                  <div class="dashboard-role-card__row">
                    <span>Request #{{ amendment.travelRequestId }}</span
                    ><span>{{ amendment.status }}</span>
                  </div>
                }
                @if (!queue.items.length) {
                  <p class="dashboard-page__empty">No amendments are awaiting final review.</p>
                }
              } @else if (roleError('adminAmendments'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading amendment queue...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Travel policies</h3>
              @if (adminPolicies(); as policies) {
                <strong>{{ policies.totalElements }}</strong>
                <p>policies returned by the policy service</p>
                @for (policy of policies.items; track policy.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ policy.name }} · Rev {{ policy.revision }}</span
                    ><span>{{ policy.active ? 'Active' : 'Inactive' }}</span>
                  </div>
                }
                @if (!policies.totalElements) {
                  <p class="dashboard-page__empty">No travel policies are available.</p>
                }
              } @else if (roleError('adminPolicies'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading policy information...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Departments</h3>
              @if (adminDepartments(); as departments) {
                <strong>{{ departments.totalElements }}</strong>
                <p>departments available</p>
                @for (department of departments.items; track department.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ department.code }} · {{ department.name }}</span
                    ><span>{{ department.active ? 'Active' : 'Inactive' }}</span>
                  </div>
                }
                @if (!departments.totalElements) {
                  <p class="dashboard-page__empty">No departments are available.</p>
                }
              } @else if (roleError('adminDepartments'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading department information...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Users in your department</h3>
              @if (adminUsers(); as users) {
                <strong>{{ users.totalElements }}</strong>
                <p>users in the department assigned to your profile</p>
                @for (user of users.items; track user.id) {
                  <div class="dashboard-role-card__row">
                    <span>{{ user.displayName }}</span><span>{{
                      user.active ? 'Active' : 'Inactive'
                    }}</span>
                  </div>
                }
                @if (!users.totalElements) {
                  <p class="dashboard-page__empty">No users were returned for this department.</p>
                }
              } @else if (authFacade.currentUser()?.departmentId === null) {
                <p class="dashboard-page__empty">
                  No department is assigned to this Admin profile; the backend user list requires a
                  department ID.
                </p>
              } @else if (roleError('adminUsers'); as message) {
                <p class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</p>
              } @else {
                <p role="status">Loading department users...</p>
              }
            </article>
            <article class="dashboard-role-card aurelis-glass-subtle">
              <h3>Audit scope</h3>
              <p>
                The API exposes actor timelines and entity timelines, not a global audit feed. This
                dashboard shows your actor timeline below; entity audit history requires an entity
                selection.
              </p>
            </article>
          </div>
        </section>
      }

      <section class="dashboard-page__section" aria-labelledby="summary-heading">
        <h2 id="summary-heading" class="dashboard-page__section-title">Your travel summary</h2>
        @if (travelReport(); as travel) {
          <div class="dashboard-page__metrics">
            <article class="dashboard-page__metric aurelis-glass-subtle">
              <span class="dashboard-page__metric-label">Travel requests</span>
              <strong class="dashboard-page__metric-value">{{ travel.totalRequests }}</strong>
            </article>
            <article class="dashboard-page__metric aurelis-glass-subtle">
              <span class="dashboard-page__metric-label">Estimated budget</span>
              <strong class="dashboard-page__metric-value">
                {{ travel.currency }} {{ travel.totalEstimatedBudget }}
              </strong>
            </article>
          </div>
          @if (travel.requests.length) {
            <div class="dashboard-page__requests aurelis-glass-subtle">
              <h3 class="dashboard-page__list-title">Requests this month</h3>
              <ul>
                @for (request of travel.requests; track request.id) {
                  <li class="dashboard-page__request">
                    <span>
                      <strong>{{ request.destination }}</strong>
                      <span class="dashboard-page__request-dates">
                        {{ request.startDate }} - {{ request.endDate }}
                      </span>
                    </span>
                    <span class="dashboard-page__request-status">{{ request.status }}</span>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="dashboard-page__empty">No travel requests in this reporting period.</p>
          }
        } @else if (travelError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
        } @else {
          <p class="dashboard-page__loading" role="status">Loading travel summary...</p>
        }
      </section>

      <section class="dashboard-page__section" aria-labelledby="expense-heading">
        <h2 id="expense-heading" class="dashboard-page__section-title">Expense summary</h2>
        @if (expenseReport(); as expense) {
          <div class="dashboard-page__metrics">
            <article class="dashboard-page__metric aurelis-glass-subtle">
              <span class="dashboard-page__metric-label">Expense claims</span>
              <strong class="dashboard-page__metric-value">{{ expense.claimCount }}</strong>
            </article>
            <article class="dashboard-page__metric aurelis-glass-subtle">
              <span class="dashboard-page__metric-label">Expenses</span>
              <strong class="dashboard-page__metric-value">
                {{ expense.currency }} {{ expense.totalExpenses }}
              </strong>
            </article>
            <article class="dashboard-page__metric aurelis-glass-subtle">
              <span class="dashboard-page__metric-label">Reimbursements</span>
              <strong class="dashboard-page__metric-value">
                {{ expense.currency }} {{ expense.totalReimbursements }}
              </strong>
            </article>
          </div>
        } @else if (expenseError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
        } @else {
          <p class="dashboard-page__loading" role="status">Loading expense summary...</p>
        }
      </section>

      <section class="dashboard-page__section" aria-labelledby="audit-heading">
        <h2 id="audit-heading" class="dashboard-page__section-title">Recent account activity</h2>
        @if (auditError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
        } @else if (auditEvents(); as events) {
          @if (events.length) {
            <div class="dashboard-page__requests aurelis-glass-subtle">
              <ul>
                @for (event of events; track event.id) {
                  <li class="dashboard-page__request">
                    <span>
                      <strong>{{ event.eventType }}</strong>
                      <span class="dashboard-page__request-dates">
                        {{ event.entityType }} #{{ event.entityId }} · {{ event.occurredAt }}
                      </span>
                    </span>
                  </li>
                }
              </ul>
            </div>
          } @else {
            <p class="dashboard-page__empty">No account activity is available.</p>
          }
        } @else {
          <p class="dashboard-page__loading" role="status">Loading account activity...</p>
        }
      </section>
    </section>
  `,
  styles: [
    `
      .dashboard-page {
        display: flex;
        flex-direction: column;
        gap: var(--space-5);
        max-width: 72rem;
      }

      .dashboard-page__header {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
      }

      .dashboard-shortcuts {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2);
      }

      .dashboard-page__title {
        margin: 0;
        font-size: var(--text-2xl);
        font-weight: 700;
        color: var(--text-primary);
      }

      .dashboard-page__greeting {
        margin: 0;
        font-size: var(--text-sm);
        color: var(--text-secondary);

        strong {
          color: var(--text-primary);
        }
      }

      .dashboard-page__context {
        margin: 0;
        color: var(--text-muted);
        font-size: var(--text-sm);
      }

      .dashboard-page__section {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
      }

      .dashboard-page__section-title,
      .dashboard-page__list-title {
        margin: 0;
        color: var(--text-primary);
        font-size: var(--text-lg);
        font-weight: 650;
      }

      .dashboard-page__metrics {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
        gap: var(--space-3);
      }

      .dashboard-page__metric {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        padding: var(--space-4);
        border-radius: var(--radius-lg);
      }

      .dashboard-page__metric-label,
      .dashboard-page__request-dates,
      .dashboard-page__loading,
      .dashboard-page__empty {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }

      .dashboard-page__metric-value {
        color: var(--text-primary);
        font-size: var(--text-xl);
      }

      .dashboard-page__requests {
        padding: var(--space-4);
        border-radius: var(--radius-lg);
      }

      .dashboard-page__requests ul {
        margin: var(--space-3) 0 0;
        padding: 0;
        list-style: none;
      }

      .dashboard-page__request {
        display: flex;
        justify-content: space-between;
        gap: var(--space-3);
        padding: var(--space-3) 0;
        border-top: 1px solid var(--grid-line);
      }

      .dashboard-page__request > span:first-child {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        color: var(--text-primary);
      }

      .dashboard-page__request-status {
        align-self: flex-start;
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }

      .dashboard-page__loading,
      .dashboard-page__empty {
        margin: 0;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly reportingApi = inject(ReportingApiService);
  private readonly auditApi = inject(AuditApiService);
  private readonly approvalApi = inject(ApprovalApiService);
  private readonly amendmentApi = inject(TravelAmendmentApiService);
  private readonly expenseApi = inject(ExpenseApiService);
  private readonly financeApi = inject(FinanceApiService);
  private readonly policyApi = inject(PolicyApiService);
  private readonly departmentApi = inject(DepartmentApiService);
  private readonly userApi = inject(UserApiService);
  protected readonly authFacade = inject(AuthFacadeService);

  protected readonly travelReport = signal<TravelReportResponse | null>(null);
  protected readonly expenseReport = signal<ExpenseReportResponse | null>(null);
  protected readonly auditEvents = signal<AuditEventResponse[] | null>(null);
  protected readonly profileError = signal<string | null>(null);
  protected readonly travelError = signal<string | null>(null);
  protected readonly expenseError = signal<string | null>(null);
  protected readonly auditError = signal<string | null>(null);
  protected readonly roleErrors = signal<Record<string, string>>({});
  protected readonly employeeClaims = signal<PageResponse<ExpenseClaimResponse> | null>(null);
  protected readonly employeeReimbursements = signal<PageResponse<ReimbursementResponse> | null>(
    null,
  );
  protected readonly managerQueue = signal<PageResponse<TravelRequestResponse> | null>(null);
  protected readonly managerAmendments = signal<{
    readonly items: readonly TravelAmendmentResponse[];
  } | null>(null);
  protected readonly managerHistory = signal<PageResponse<
    import('../../shared/models/dashboard.model').ApprovalStepResponse
  > | null>(null);
  protected readonly adminHistory = signal<PageResponse<
    import('../../shared/models/dashboard.model').ApprovalStepResponse
  > | null>(null);
  protected readonly financeQueue = signal<PageResponse<ExpenseClaimResponse> | null>(null);
  protected readonly financeHistory = signal<PageResponse<AuditEventResponse> | null>(null);
  protected readonly financeReimbursements = signal<PageResponse<ReimbursementResponse> | null>(
    null,
  );
  protected readonly adminQueue = signal<PageResponse<TravelRequestResponse> | null>(null);
  protected readonly adminAmendments = signal<{
    readonly items: readonly TravelAmendmentResponse[];
  } | null>(null);
  protected readonly adminPolicies = signal<PageResponse<TravelPolicyResponse> | null>(null);
  protected readonly adminDepartments = signal<PageResponse<DepartmentResponse> | null>(null);
  protected readonly adminUsers = signal<PageResponse<UserResponse> | null>(null);

  protected dashboardTitle(): string {
    const role = this.activeRole();
    if (role === 'ADMIN') return 'Welcome to the Admin workspace';
    if (role === 'FINANCE') return 'Welcome to Finance';
    if (role === 'MANAGER') return 'Welcome, Manager';
    return 'Welcome to your travel workspace';
  }

  protected dashboardContext(): string {
    const role = this.activeRole();
    if (role === 'ADMIN')
      return 'Approval queues, policy and department information come from Admin-authorized APIs. Audit timelines are limited to actor or entity scope.';
    if (role === 'FINANCE')
      return 'Finance review, decision history and reimbursement data are loaded from Finance-authorized APIs.';
    if (role === 'MANAGER')
      return 'Assigned travel approvals, amendment reviews and Manager decision history are loaded from Manager APIs.';
    return 'Your current reporting period and recent account activity.';
  }

  protected hasRole(role: 'EMPLOYEE' | 'MANAGER' | 'FINANCE' | 'ADMIN'): boolean {
    return this.activeRole() === role;
  }

  private activeRole(): 'EMPLOYEE' | 'MANAGER' | 'FINANCE' | 'ADMIN' {
    const roles = this.authFacade.roleHints();
    if (roles.includes('ADMIN')) return 'ADMIN';
    if (roles.includes('FINANCE')) return 'FINANCE';
    if (roles.includes('MANAGER')) return 'MANAGER';
    return 'EMPLOYEE';
  }

  protected roleError(key: string): string | null {
    return this.roleErrors()[key] ?? null;
  }

  private setRoleError(key: string, error: unknown, fallback: string): void {
    this.roleErrors.update((errors) => ({ ...errors, [key]: apiErrorMessage(error, fallback) }));
  }

  private clearRoleError(key: string): void {
    this.roleErrors.update((errors) => {
      const next = { ...errors };
      delete next[key];
      return next;
    });
  }

  private loadRoleDashboards(): void {
    if (this.hasRole('EMPLOYEE')) {
      this.expenseApi
        .listMyClaims()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.employeeClaims.set(data);
            this.clearRoleError('employeeClaims');
          },
          error: (error: unknown) =>
            this.setRoleError('employeeClaims', error, 'Unable to load your expense claims.'),
        });
      this.expenseApi
        .listMyReimbursements()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.employeeReimbursements.set(data);
            this.clearRoleError('employeeReimbursements');
          },
          error: (error: unknown) =>
            this.setRoleError(
              'employeeReimbursements',
              error,
              'Unable to load your reimbursements.',
            ),
        });
    }
    if (this.hasRole('MANAGER')) {
      this.approvalApi
        .managerQueue()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.managerQueue.set(data);
            this.clearRoleError('managerQueue');
          },
          error: (error: unknown) =>
            this.setRoleError('managerQueue', error, 'Unable to load the Manager approval queue.'),
        });
      this.amendmentApi
        .managerQueue()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.managerAmendments.set(data);
            this.clearRoleError('managerAmendments');
          },
          error: (error: unknown) =>
            this.setRoleError(
              'managerAmendments',
              error,
              'Unable to load the Manager amendment queue.',
            ),
        });
      this.approvalApi
        .managerHistory()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.managerHistory.set(data);
            this.clearRoleError('managerHistory');
          },
          error: (error: unknown) =>
            this.setRoleError('managerHistory', error, 'Unable to load Manager decision history.'),
        });
    }
    if (this.hasRole('FINANCE')) {
      this.financeApi
        .reviewQueue()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.financeQueue.set(data);
            this.clearRoleError('financeQueue');
          },
          error: (error: unknown) =>
            this.setRoleError('financeQueue', error, 'Unable to load the Finance review queue.'),
        });
      this.financeApi
        .decisionHistory()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.financeHistory.set(data);
            this.clearRoleError('financeHistory');
          },
          error: (error: unknown) =>
            this.setRoleError('financeHistory', error, 'Unable to load Finance decision history.'),
        });
      this.financeApi
        .reimbursements()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.financeReimbursements.set(data);
            this.clearRoleError('financeReimbursements');
          },
          error: (error: unknown) =>
            this.setRoleError(
              'financeReimbursements',
              error,
              'Unable to load Finance reimbursement history.',
            ),
        });
    }
    if (this.hasRole('ADMIN')) {
      this.approvalApi
        .adminQueue()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.adminQueue.set(data);
            this.clearRoleError('adminQueue');
          },
          error: (error: unknown) =>
            this.setRoleError('adminQueue', error, 'Unable to load the Admin travel queue.'),
        });
      this.approvalApi
        .adminHistory()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.adminHistory.set(data);
            this.clearRoleError('adminHistory');
          },
          error: (error: unknown) =>
            this.setRoleError('adminHistory', error, 'Unable to load Admin decision history.'),
        });
      this.amendmentApi
        .adminQueue()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.adminAmendments.set(data);
            this.clearRoleError('adminAmendments');
          },
          error: (error: unknown) =>
            this.setRoleError(
              'adminAmendments',
              error,
              'Unable to load the Admin amendment queue.',
            ),
        });
      this.policyApi
        .list()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.adminPolicies.set(data);
            this.clearRoleError('adminPolicies');
          },
          error: (error: unknown) =>
            this.setRoleError('adminPolicies', error, 'Unable to load travel policy information.'),
        });
      this.departmentApi
        .list()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (data) => {
            this.adminDepartments.set(data);
            this.clearRoleError('adminDepartments');
          },
          error: (error: unknown) =>
            this.setRoleError('adminDepartments', error, 'Unable to load departments.'),
        });
    }
  }

  private loadAdminDepartmentUsers(profile: UserResponse): void {
    if (profile.departmentId === null) return;
    this.userApi
      .listByDepartment(profile.departmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.adminUsers.set(data);
          this.clearRoleError('adminUsers');
        },
        error: (error: unknown) =>
          this.setRoleError('adminUsers', error, 'Unable to load users for your department.'),
      });
  }

  ngOnInit(): void {
    this.loadRoleDashboards();
    const currentUser = this.authFacade.currentUser();
    if (currentUser) {
      this.loadAuditTimeline(currentUser.id);
      if (this.hasRole('ADMIN')) this.loadAdminDepartmentUsers(currentUser);
    } else {
      this.authFacade
        .loadProfile()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (user) => {
            this.loadAuditTimeline(user.id);
            if (this.hasRole('ADMIN')) this.loadAdminDepartmentUsers(user);
          },
          error: (error: unknown) =>
            this.profileError.set(apiErrorMessage(error, 'Unable to load your profile.')),
        });
    }

    const today = new Date();
    const from = new Date(today.getFullYear(), today.getMonth(), 1);
    this.reportingApi
      .travelReport(this.toDateParameter(from), this.toDateParameter(today))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => this.travelReport.set(report),
        error: (error: unknown) =>
          this.travelError.set(apiErrorMessage(error, 'Unable to load your travel summary.')),
      });
    this.reportingApi
      .expenseReport(this.toDateParameter(from), this.toDateParameter(today))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => this.expenseReport.set(report),
        error: (error: unknown) =>
          this.expenseError.set(apiErrorMessage(error, 'Unable to load your expense summary.')),
      });
  }

  private toDateParameter(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  private loadAuditTimeline(actorId: number): void {
    this.auditApi
      .actorTimeline(actorId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.auditEvents.set(response.items),
        error: (error: unknown) =>
          this.auditError.set(apiErrorMessage(error, 'Unable to load account activity.')),
      });
  }
}
