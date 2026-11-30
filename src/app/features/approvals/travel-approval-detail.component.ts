import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import {
  ApprovalDecisionRequest,
  ApprovalReviewResponse,
  ApprovalStepResponse,
  TravelItineraryVersionResponse,
} from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { UserResponse } from '../../shared/models/user.model';
import { ApprovalAction, ApprovalDecisionFormComponent, ApprovalStage } from './shared/approval-decision-form.component';
import { ApprovalTimelineComponent } from './shared/approval-timeline.component';
import { ItinerarySnapshotComponent } from './shared/itinerary-snapshot.component';
import { TravelSummaryCardComponent } from './shared/travel-summary-card.component';
import { ApprovalLoadingStateComponent } from './shared/approval-loading-state.component';

@Component({
  selector: 'app-travel-approval-detail',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ApprovalDecisionFormComponent, ApprovalTimelineComponent, ItinerarySnapshotComponent, TravelSummaryCardComponent, ApprovalLoadingStateComponent],
  template: `
    <section class="detail-page">
      <a class="back-link" [routerLink]="queueLink">← Back to {{ stage === 'MANAGER' ? 'team queue' : 'Admin queue' }}</a>
      @if (loading()) {
        <app-approval-loading-state label="Loading travel request" />
      } @else if (request(); as travel) {
        <header class="detail-heading"><div><p class="eyebrow">{{ stage === 'MANAGER' ? 'Manager decision' : 'Final Admin decision' }}</p><h1>Travel request review</h1><p>Request #{{ travel.id }} · {{ travel.currentStage || travel.status.replaceAll('_', ' ') }}</p></div><span class="status-pill">{{ travel.status.replaceAll('_', ' ') }}</span></header>
        @if (loadError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ loadError() }}</div> }
        @if (feedback()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ feedback() }}</div> }

        <app-travel-summary-card [request]="travel" [employee]="employee()" />
        @if (employeeError()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ employeeError() }}</div> }

        @if (stage === 'ADMIN') {
          <section class="review-card aurelis-card" aria-labelledby="manager-decision-title">
            <div><p class="eyebrow">Completed first stage</p><h2 id="manager-decision-title">Manager recommendation</h2></div>
            @if (managerDecision(); as decision) {
              <dl class="review-card__facts"><div><dt>Outcome</dt><dd>{{ decision.status }}</dd></div><div><dt>Reviewer ID</dt><dd>{{ decision.decisionActorId ? ('#' + decision.decisionActorId) : '—' }}</dd></div><div><dt>Recorded</dt><dd>{{ decision.decisionAt ? (decision.decisionAt | date:'medium') : '—' }}</dd></div></dl>
              <p class="decision-comment">{{ decision.decisionComment || 'No Manager comments were recorded.' }}</p>
            } @else { <p class="state-copy">Manager decision details are not available.</p> }
          </section>
          <section class="review-card aurelis-card" aria-labelledby="policy-title">
            <div><p class="eyebrow">Backend evaluation</p><h2 id="policy-title">Travel policy review</h2></div>
            @if (policyEvaluation(); as policy) {
              <dl class="review-card__facts"><div><dt>Policy</dt><dd>{{ policy.policyName }} · revision {{ policy.policyRevision }}</dd></div><div><dt>Budget limit</dt><dd>{{ policy.budgetLimit | currency:travel.currency:'code':'1.0-2' }}</dd></div><div><dt>Allowed classes</dt><dd>{{ policy.allowedClassesCsv }}</dd></div><div><dt>Evaluated</dt><dd>{{ policy.evaluatedAt | date:'medium' }}</dd></div></dl>
              @if (policy.violations.length) { <ul class="violations">@for (violation of policy.violations; track violation.id) { <li><strong>{{ violation.ruleCode }}</strong><span>{{ violation.explanation }}</span><small>Observed: {{ violation.observedValue }} · Allowed: {{ violation.allowedValue }}</small></li> }</ul> }
              @else { <p class="state-copy">No policy violations were returned.</p> }
            } @else { <p class="state-copy">No policy evaluation was returned for this request.</p> }
          </section>
          <section class="review-card aurelis-card" aria-labelledby="itinerary-title">
            <div><p class="eyebrow">Available itinerary history</p><h2 id="itinerary-title">Travel itinerary</h2></div>
            @if (itineraryError()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ itineraryError() }}</div> }
            @if (versions().length) { <app-itinerary-snapshot title="Latest effective itinerary snapshot" [snapshot]="latestVersion()!.snapshot" /> }
            @else { <p class="state-copy">No effective itinerary snapshot is available from the current approval API. Segment and stay reads are owner-scoped; the Admin version history may be empty until an amendment baseline is recorded.</p> }
          </section>
          <app-approval-timeline title="Available Manager history" [steps]="managerDecision() ? [managerDecision()!] : []" emptyMessage="No Manager decision is available for this request." />
        } @else {
          <section class="review-card aurelis-card" aria-labelledby="itinerary-title">
            <div><p class="eyebrow">Request information</p><h2 id="itinerary-title">Travel segments and stays</h2></div>
            <p class="state-copy">The current backend exposes segment and stay reads to the request owner only. This Manager view does not request that owner-scoped data.</p>
          </section>
        }

        @if (canDecide()) {
          <app-approval-decision-form [stage]="stage" kind="TRAVEL" [busy]="saving()" (decide)="submitDecision($event.action, $event.reason)" />
        } @else if (!actorProfileLoaded()) {
          <div class="aurelis-alert aurelis-alert--info" role="status">Your account identity could not be confirmed, so approval controls remain disabled.</div>
        } @else if (travel.employeeId === auth.currentUser()?.id) {
          <div class="aurelis-alert aurelis-alert--info" role="status">You cannot approve your own travel request. Decision controls are hidden.</div>
        } @else {
          <div class="aurelis-alert aurelis-alert--info" role="status">This request is no longer awaiting a {{ stage === 'MANAGER' ? 'Manager' : 'Admin' }} decision. Decision controls are disabled.</div>
        }
        @if (decisionError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ decisionError() }}</div> }
      } @else if (loadError()) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ loadError() }}</div>
        <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="loadDetails()">Retry</button>
      }
    </section>
  `,
  styles: [`
    .detail-page { display:grid; gap:var(--space-4); max-width:76rem; }
    .back-link { width:max-content; color:var(--text-secondary); font-size:var(--text-sm); text-decoration:none; }
    .back-link:hover { color:var(--brand-primary); }
    .detail-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:var(--space-3); }
    h1 { margin:0; color:var(--text-primary); font-size:clamp(1.5rem,3vw,var(--text-2xl)); }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-lg); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    .detail-heading p:last-child,.state-copy { margin:var(--space-2) 0 0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.55; }
    .status-pill { flex:0 0 auto; padding:.35rem .7rem; border:1px solid var(--glass-border-strong); border-radius:999px; color:var(--text-primary); font-size:var(--text-xs); }
    .review-card { display:grid; gap:var(--space-3); padding:var(--space-5); border-radius:var(--radius-xl); }
    .review-card__facts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr)); gap:var(--space-3); margin:0; }
    dt { color:var(--text-muted); font-size:var(--text-xs); } dd { margin:var(--space-1) 0 0; color:var(--text-primary); font-size:var(--text-sm); font-weight:600; overflow-wrap:anywhere; }
    .decision-comment { margin:0; color:var(--text-secondary); font-size:var(--text-sm); white-space:pre-wrap; overflow-wrap:anywhere; }
    .violations { display:grid; gap:var(--space-2); margin:0; padding:0; list-style:none; }
    .violations li { display:grid; gap:.25rem; padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .violations strong,.violations span { color:var(--text-primary); font-size:var(--text-sm); } .violations small { color:var(--text-secondary); font-size:var(--text-xs); }
    @media (max-width:620px) { .detail-heading { flex-direction:column; } .review-card { padding:var(--space-4); } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelApprovalDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly approvalApi = inject(ApprovalApiService);
  private readonly amendmentApi = inject(TravelAmendmentApiService);
  private readonly users = inject(UserApiService);
  protected readonly auth = inject(AuthFacadeService);
  protected readonly stage: ApprovalStage = (this.route.snapshot.data['stage'] as ApprovalStage | undefined) ?? 'MANAGER';
  protected readonly queueLink = this.stage === 'MANAGER' ? '/app/approvals' : '/app/travel-approvals';
  private readonly requestId = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly request = signal<TravelRequestResponse | null>(null);
  protected readonly review = signal<ApprovalReviewResponse | null>(null);
  protected readonly employee = signal<UserResponse | null>(null);
  protected readonly employeeError = signal<string | null>(null);
  protected readonly versions = signal<readonly TravelItineraryVersionResponse[]>([]);
  protected readonly itineraryError = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly decisionError = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly actionCommitted = signal(false);
  protected readonly actorProfileLoaded = signal(this.auth.currentUser() !== null);
  protected readonly managerDecision = computed(() => this.review()?.managerDecision ?? null);
  protected readonly policyEvaluation = computed(() => this.review()?.policyEvaluation ?? null);
  protected readonly latestVersion = computed(() => this.versions().at(-1) ?? null);
  protected readonly canDecide = computed(() => {
    const status = this.request()?.status;
    const actorId = this.auth.currentUser()?.id;
    return !this.actionCommitted() && this.actorProfileLoaded() && actorId !== undefined && this.request()?.employeeId !== actorId &&
      (this.stage === 'MANAGER' ? status === 'SUBMITTED' : status === 'PENDING_ADMIN_APPROVAL' && this.managerDecision()?.status === 'APPROVED');
  });

  ngOnInit(): void {
    if (!this.auth.currentUser()) {
      this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => this.actorProfileLoaded.set(true),
        error: () => this.actorProfileLoaded.set(false),
      });
    }
    this.loadDetails();
  }

  protected loadDetails(): void {
    this.loading.set(true); this.loadError.set(null); this.decisionError.set(null);
    if (!Number.isSafeInteger(this.requestId) || this.requestId <= 0) {
      this.loadError.set('The travel request identifier is invalid.'); this.loading.set(false); return;
    }
    if (this.stage === 'MANAGER') {
      this.approvalApi.managerDetails(this.requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (request) => { this.request.set(request); this.loading.set(false); },
        error: (error: unknown) => { this.loadError.set(apiErrorMessage(error, 'Unable to load this assigned team request.')); this.loading.set(false); },
      });
      return;
    }
    this.approvalApi.adminDetails(this.requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (review) => {
        this.review.set(review); this.request.set(review.request); this.loading.set(false);
        this.loadEmployee(review.request.employeeId);
        this.loadItineraryVersions(review.request.id);
      },
      error: (error: unknown) => { this.loadError.set(apiErrorMessage(error, 'Unable to load the final review for this request.')); this.loading.set(false); },
    });
  }

  private loadEmployee(employeeId: number): void {
    this.users.getById(employeeId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (employee) => { this.employee.set(employee); this.employeeError.set(null); },
      error: (error: unknown) => this.employeeError.set(apiErrorMessage(error, 'Employee profile details are unavailable; the request provides only an employee ID.')),
    });
  }

  private loadItineraryVersions(id: number): void {
    this.amendmentApi.listItineraryVersions(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (versions) => { this.versions.set(versions); this.itineraryError.set(null); },
      error: (error: unknown) => this.itineraryError.set(apiErrorMessage(error, 'The available itinerary history could not be loaded.')),
    });
  }

  protected submitDecision(action: ApprovalAction, reason: string): void {
    if (this.saving() || !this.canDecide()) return;
    this.saving.set(true); this.decisionError.set(null); this.feedback.set(null);
    const body: ApprovalDecisionRequest = { status: action, decisionComment: reason || null };
    const request$ = this.stage === 'MANAGER' ? this.approvalApi.managerDecision(this.requestId, body) : this.approvalApi.adminDecision(this.requestId, body);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (decision: ApprovalStepResponse) => {
        this.saving.set(false); this.actionCommitted.set(true);
        this.feedback.set(action === 'APPROVE' ? `${this.stage === 'MANAGER' ? 'Manager approval recorded. The request advances to Admin final review.' : 'Final Admin approval recorded.'}` : `${this.stage === 'MANAGER' ? 'Request rejected by Manager.' : 'Request rejected at final Admin review.'} ${decision.decisionComment || ''}`.trim());
        this.loadDetails();
      },
      error: (error: unknown) => { this.saving.set(false); this.decisionError.set(apiErrorMessage(error, 'The decision could not be recorded. Refresh and review the latest request state.')); },
    });
  }
}
