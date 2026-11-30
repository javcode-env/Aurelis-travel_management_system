import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { AuditApiService } from '../../core/services/audit-api.service';
import { AuditEventResponse } from '../../shared/models/audit.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <section class="admin-page">
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Aurelis administration</p>
          <h1>Management workspace</h1>
          <p>Manage employee access, departments, and expense policy versions.</p>
        </div>
      </header>

      <div class="admin-grid">
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/users">
          <span class="admin-action-card__index">01</span>
          <h2>User management</h2>
          <p>Provision employee accounts and update supported profile assignments.</p>
          <span class="admin-action-card__link"
            >Open user directory <span aria-hidden="true">→</span></span
          >
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/departments">
          <span class="admin-action-card__index">02</span>
          <h2>Departments</h2>
          <p>Review active departments, create new records, and edit department details.</p>
          <span class="admin-action-card__link"
            >Manage departments <span aria-hidden="true">→</span></span
          >
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/policies">
          <span class="admin-action-card__index">03</span>
          <h2>Expense policies</h2>
          <p>Manage global or department-scoped policies and their version history.</p>
          <span class="admin-action-card__link"
            >Manage policies <span aria-hidden="true">→</span></span
          >
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/approvals">
          <span class="admin-action-card__index">04</span>
          <h2>Travel approvals</h2>
          <p>Open the existing Admin final-decision queue for Manager-approved travel.</p>
          <span class="admin-action-card__link"
            >Review queue <span aria-hidden="true">→</span></span
          >
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/expenses">
          <span class="admin-action-card__index">05</span>
          <h2>Expense oversight</h2>
          <p>Look up expense claims using the existing Admin oversight workflow.</p>
          <span class="admin-action-card__link"
            >Open claim lookup <span aria-hidden="true">→</span></span
          >
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/workflows">
          <span class="admin-action-card__index">06</span><h2>Workflow management</h2>
          <p>Inspect and configure the supported two-stage Manager then Admin approval workflow.</p>
          <span class="admin-action-card__link">Open workflows <span aria-hidden="true">→</span></span>
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/audit">
          <span class="admin-action-card__index">07</span><h2>Audit logs</h2>
          <p>Look up the recorded audit timeline for a specific entity and ID.</p>
          <span class="admin-action-card__link">Search audit history <span aria-hidden="true">→</span></span>
        </a>
        <a class="admin-action-card aurelis-glass" routerLink="/app/admin/amendments">
          <span class="admin-action-card__index">08</span><h2>Amendment approvals</h2>
          <p>Review Manager-approved itinerary changes at the final Admin stage.</p>
          <span class="admin-action-card__link">Open amendments <span aria-hidden="true">→</span></span>
        </a>
      </div>

      <section class="admin-queue aurelis-glass-subtle" aria-labelledby="admin-queue-title">
        <div><p>FINAL REVIEW</p><h2 id="admin-queue-title">Travel approval queue</h2><span>Manager-approved trips awaiting an Admin decision</span></div>
        @if (queueLoading()) { <p role="status">Loading Admin approval queue…</p> }
        @else if (queueError()) { <p class="queue-error" role="alert">{{ queueError() }}</p> }
        @else if (queue(); as data) { <strong>{{ data.totalElements }}<small> pending</small></strong> }
        <a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/admin/approvals">Review queue <span aria-hidden="true">→</span></a>
      </section>

      <section class="admin-activity aurelis-glass-subtle" aria-labelledby="admin-activity-title">
        <div class="activity-heading"><div><p>RECENT ACTIVITY</p><h2 id="admin-activity-title">Your audit timeline</h2><span>Actor-scoped events from the authenticated Admin account</span></div><a class="aurelis-btn aurelis-btn--ghost" routerLink="/app/admin/audit">Entity audit lookup <span aria-hidden="true">→</span></a></div>
        @if (activityLoading()) { <p role="status">Loading your activity…</p> }
        @else if (activityError()) { <p class="queue-error" role="alert">{{ activityError() }}</p> }
        @else if (activity()?.length) { <div class="activity-list">@for (event of activity()!.slice(0,4); track event.id) { <div class="activity-row"><span aria-hidden="true"></span><strong>{{ event.eventType.replaceAll('_',' ') }}</strong><small>{{ event.entityType }} #{{ event.entityId }}</small><time>{{ event.occurredAt | date:'medium' }}</time></div> }</div> }
        @else { <p class="activity-empty">No actor activity is currently available. The entity audit search remains available above.</p> }
      </section>

      <aside class="admin-scope-note aurelis-glass-subtle">
        <h2>Reporting scope</h2>
        <p>
          Organization-wide reporting metrics are not available through the current Admin API. This
          workspace uses management shortcuts instead of estimated counts or analytics.
        </p>
      </aside>
    </section>
      `,
  styles: [`
    .admin-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))}.admin-queue{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:var(--space-4);padding:var(--space-4);border-radius:var(--radius-xl)}.admin-queue>div>p,.activity-heading p{margin:0 0 .3rem;color:var(--brand-primary);font-size:var(--text-xs);font-weight:750;letter-spacing:.1em}.admin-queue h2,.activity-heading h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.admin-queue>div>span,.activity-heading span{display:block;margin-top:.25rem;color:var(--text-secondary);font-size:var(--text-sm)}.admin-queue>strong{color:var(--text-primary);font-size:1.75rem}.admin-queue>strong small{font-size:var(--text-xs);font-weight:500;color:var(--text-muted)}.admin-queue>[role=status],.queue-error{margin:0;color:var(--text-secondary);font-size:var(--text-sm)}.queue-error{color:var(--color-danger,#ef6875)}.admin-activity{display:grid;gap:var(--space-3);padding:var(--space-4);border-radius:var(--radius-xl)}.activity-heading{display:flex;justify-content:space-between;align-items:center;gap:var(--space-4)}.activity-list{display:grid}.activity-row{display:grid;grid-template-columns:.6rem minmax(8rem,1fr) minmax(9rem,1fr) auto;align-items:center;gap:var(--space-3);padding:.7rem 0;border-top:1px solid var(--grid-line);font-size:var(--text-sm)}.activity-row>span{width:.55rem;height:.55rem;border-radius:50%;background:var(--brand-primary)}.activity-row strong{color:var(--text-primary)}.activity-row small,.activity-row time,.activity-empty{color:var(--text-secondary);font-size:var(--text-xs)}.activity-row small{overflow-wrap:anywhere}.activity-empty{margin:0;line-height:1.5}@media(max-width:650px){.admin-queue{grid-template-columns:1fr auto}.admin-queue>strong,.admin-queue>[role=status],.queue-error{grid-column:1/-1}.admin-queue>a{grid-column:1/-1;justify-self:start}.activity-heading{align-items:stretch;flex-direction:column}.activity-row{grid-template-columns:.55rem 1fr auto}.activity-row small{grid-column:2}.activity-row time{grid-column:3;grid-row:1/3}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOverviewComponent implements OnInit {
  private readonly api = inject(ApprovalApiService);
  private readonly auditApi = inject(AuditApiService);
  private readonly auth = inject(AuthFacadeService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly queue = signal<PageResponse<TravelRequestResponse> | null>(null);
  protected readonly queueLoading = signal(true);
  protected readonly queueError = signal<string | null>(null);
  protected readonly activity = signal<readonly AuditEventResponse[] | null>(null);
  protected readonly activityLoading = signal(true);
  protected readonly activityError = signal<string | null>(null);
  ngOnInit(): void {
    this.api.adminQueue(0, 5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.queue.set(response); this.queueLoading.set(false); },
      error: (error: unknown) => { this.queueError.set(apiErrorMessage(error, 'Unable to load the Admin travel queue.')); this.queueLoading.set(false); },
    });
    const user = this.auth.currentUser();
    if (user) this.loadActivity(user.id);
    else this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (profile) => this.loadActivity(profile.id),
      error: (error: unknown) => { this.activityError.set(apiErrorMessage(error, 'Unable to load Admin profile activity.')); this.activityLoading.set(false); },
    });
  }
  private loadActivity(actorId: number): void {
    this.auditApi.actorTimeline(actorId, 0, 4).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.activity.set(response.items); this.activityLoading.set(false); },
      error: (error: unknown) => { this.activityError.set(apiErrorMessage(error, 'Unable to load Admin profile activity.')); this.activityLoading.set(false); },
    });
  }
}
