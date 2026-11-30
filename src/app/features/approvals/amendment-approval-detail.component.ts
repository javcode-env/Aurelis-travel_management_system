import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import {
  ApprovalReviewResponse,
  TravelAmendmentDecisionRequest,
  TravelAmendmentResponse,
  TravelAmendmentSnapshot,
  TravelItineraryVersionResponse,
} from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { UserResponse } from '../../shared/models/user.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { ApprovalAction, ApprovalDecisionFormComponent, ApprovalStage } from './shared/approval-decision-form.component';
import { ApprovalTimelineComponent } from './shared/approval-timeline.component';
import { ItinerarySnapshotComponent } from './shared/itinerary-snapshot.component';
import { TravelSummaryCardComponent } from './shared/travel-summary-card.component';
import { ApprovalLoadingStateComponent } from './shared/approval-loading-state.component';

@Component({
  selector: 'app-amendment-approval-detail',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink, ApprovalDecisionFormComponent, ApprovalTimelineComponent, ItinerarySnapshotComponent, TravelSummaryCardComponent, ApprovalLoadingStateComponent],
  template: `
    <section class="amendment-detail">
      <a class="back-link" routerLink="/app/amendment-approvals">← Back to amendment queue</a>
      @if (loading()) { <app-approval-loading-state label="Loading amendment review" /> }
      @else if (amendment(); as item) {
        <header class="page-heading"><div><p class="eyebrow">{{ stage === 'MANAGER' ? 'Manager recommendation' : 'Admin final review' }}</p><h1>Amendment #{{ item.id }}</h1><p>Travel request #{{ item.travelRequestId }} · Base itinerary revision {{ item.baseRequestVersion }}</p></div><span class="status-pill">{{ item.status.replaceAll('_', ' ') }}</span></header>
        @if (feedback()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ feedback() }}</div> }
        @if (error()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error() }}</div> }
        <section class="metadata aurelis-card" aria-labelledby="submission-title"><div><p class="eyebrow">Submitted by Employee #{{ item.createdById }}</p><h2 id="submission-title">{{ item.reason }}</h2></div><dl><div><dt>Created</dt><dd>{{ item.createdAt | date:'medium' }}</dd></div><div><dt>Submitted</dt><dd>{{ item.submittedAt ? (item.submittedAt | date:'medium') : '—' }}</dd></div><div><dt>Updated</dt><dd>{{ item.updatedAt | date:'medium' }}</dd></div><div><dt>Current revision</dt><dd>{{ item.baseRequestVersion }}</dd></div></dl></section>
        @if (employeeError()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ employeeError() }}</div> }
        @if (request(); as travel) { <app-travel-summary-card [request]="travel" [employee]="employee()" /> }
        @else if (requestError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ requestError() }}</div> }

        @if (stage === 'ADMIN') {
          <section class="policy-card aurelis-card" aria-labelledby="policy-heading"><div><p class="eyebrow">Travel context</p><h2 id="policy-heading">Travel policy evaluation</h2></div>
            @if (policy(); as evaluation) { <dl><div><dt>Policy</dt><dd>{{ evaluation.policyName }} · revision {{ evaluation.policyRevision }}</dd></div><div><dt>Budget limit</dt><dd>{{ evaluation.budgetLimit | number:'1.0-2' }} INR</dd></div><div><dt>Permitted classes</dt><dd>{{ evaluation.allowedClassesCsv }}</dd></div><div><dt>Evaluated</dt><dd>{{ evaluation.evaluatedAt | date:'medium' }}</dd></div></dl><p>{{ evaluation.violations.length }} policy violation(s) returned for the request.</p>@if (evaluation.violations.length) { <ul class="policy-violations">@for (violation of evaluation.violations; track violation.id) { <li><strong>{{ violation.ruleCode }}</strong><span>{{ violation.explanation }}</span><small>Observed: {{ violation.observedValue }} · Allowed: {{ violation.allowedValue }}</small></li> }</ul> } }
            @else { <p class="muted">No policy evaluation was returned for the parent request.</p> }
          </section>
          @if (versionsError()) { <div class="aurelis-alert aurelis-alert--info" role="status">{{ versionsError() }}</div> }
          <div class="comparison-grid">
            <app-itinerary-snapshot title="Original effective itinerary" [snapshot]="originalSnapshot()" />
            <app-itinerary-snapshot title="Proposed itinerary" [snapshot]="item.proposedItinerary" />
          </div>
          <section class="changes-card aurelis-card" aria-labelledby="changes-heading"><h2 id="changes-heading">Changes in this proposal</h2>
            @if (originalSnapshot()) {
              @if (changes().length) { <ul>@for (change of changes(); track change) { <li>{{ change }}</li> }</ul> }
              @else { <p class="muted">The proposal matches the stored original itinerary fields.</p> }
            } @else { <p class="muted">The original effective snapshot for revision {{ item.baseRequestVersion }} is not available from the API, so a field-by-field comparison cannot be calculated.</p> }
          </section>
          <section class="context-note aurelis-glass-subtle" aria-label="Expense context unavailable"><strong>Expense context</strong><p>The API has no Admin lookup from this travel request to its expense claim. No expense details are inferred here.</p></section>
        } @else {
          <section class="comparison-grid">
            <app-itinerary-snapshot title="Original effective itinerary" [snapshot]="null" />
            <app-itinerary-snapshot title="Proposed itinerary" [snapshot]="item.proposedItinerary" />
          </section>
          <section class="changes-card aurelis-card" aria-labelledby="changes-heading"><h2 id="changes-heading">Changes in request fields</h2>
            @if (request()) { @if (managerRequestChanges().length) { <ul>@for (change of managerRequestChanges(); track change) { <li>{{ change }}</li> }</ul> } @else { <p class="muted">The request fields match the proposal.</p> } }
            <p class="muted">The request summary above shows the current effective trip fields. Exact original segment/stay details are not exposed to this Manager review: the backend permits itinerary-version reads to employees and Admins, not Managers.</p></section>
        }

        <app-approval-timeline title="Amendment decision history" [amendmentDecisions]="item.decisions" emptyMessage="No amendment decisions have been recorded." />
        @if (canDecide()) {
          <app-approval-decision-form [stage]="stage" kind="AMENDMENT" [busy]="saving()" (decide)="submitDecision($event.action, $event.reason)" />
        } @else if (!actorProfileLoaded()) {
          <div class="aurelis-alert aurelis-alert--info" role="status">Your account identity could not be confirmed, so decision controls remain disabled.</div>
        } @else if (selfSubmission()) {
          <div class="aurelis-alert aurelis-alert--info" role="status">You cannot decide your own amendment. Decision controls are hidden.</div>
        } @else {
          <div class="aurelis-alert aurelis-alert--info" role="status">This amendment is not awaiting a {{ stage }} decision. Decision controls are hidden.</div>
        }
        @if (decisionError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ decisionError() }}</div> }
        @if (stage === 'MANAGER' && item.status === 'PENDING_ADMIN_APPROVAL') { <div class="aurelis-alert aurelis-alert--info" role="status">Manager recommendation recorded. The proposed itinerary remains pending until Admin makes the final decision.</div> }
        @if (stage === 'ADMIN' && item.status === 'REJECTED') { <div class="aurelis-alert aurelis-alert--info" role="status">This amendment was rejected. The original effective itinerary remains in effect.</div> }
        @if (stage === 'ADMIN' && item.status === 'APPROVED') { <div class="aurelis-alert aurelis-alert--info" role="status">Admin approval applied the proposed itinerary as the new effective version.</div> }
      } @else if (error()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error() }}</div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load()">Retry</button> }
    </section>
  `,
  styles: [`
    .amendment-detail { display:grid; gap:var(--space-4); max-width:80rem; }
    .back-link { width:max-content; color:var(--text-secondary); font-size:var(--text-sm); text-decoration:none; }
    .back-link:hover { color:var(--brand-primary); }
    .page-heading,.metadata dl,.policy-card dl { display:flex; justify-content:space-between; gap:var(--space-3); }
    .page-heading { align-items:flex-start; }
    h1 { margin:0; color:var(--text-primary); font-size:clamp(1.55rem,3vw,var(--text-2xl)); }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-lg); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    .page-heading p:last-child { margin:var(--space-2) 0 0; color:var(--text-secondary); font-size:var(--text-sm); }
    .status-pill { padding:.35rem .7rem; border:1px solid var(--glass-border-strong); border-radius:999px; color:var(--text-primary); font-size:var(--text-xs); white-space:nowrap; }
    .metadata,.policy-card,.changes-card { display:grid; gap:var(--space-3); padding:var(--space-5); border-radius:var(--radius-xl); }
    .metadata dl { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr)); margin:0; }
    dt { color:var(--text-muted); font-size:var(--text-xs); } dd { margin:var(--space-1) 0 0; color:var(--text-primary); font-size:var(--text-sm); font-weight:600; overflow-wrap:anywhere; }
    .policy-card dl { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr)); margin:0; }
    .policy-violations { display:grid; gap:var(--space-2); margin:0; padding:0; list-style:none; }
    .policy-violations li { display:grid; gap:.25rem; padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .policy-violations strong,.policy-violations span { color:var(--text-primary); font-size:var(--text-sm); } .policy-violations small { color:var(--text-secondary); font-size:var(--text-xs); }
    .policy-card > p,.muted { margin:0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.55; }
    .comparison-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-3); }
    .changes-card ul { display:grid; gap:var(--space-2); margin:0; padding-left:1.2rem; color:var(--text-secondary); font-size:var(--text-sm); }
    .context-note { padding:var(--space-4); border-radius:var(--radius-lg); } .context-note strong { color:var(--text-primary); font-size:var(--text-sm); } .context-note p { margin:var(--space-1) 0 0; color:var(--text-secondary); font-size:var(--text-sm); }
    @media (max-width:720px) { .comparison-grid { grid-template-columns:1fr; } .metadata,.policy-card,.changes-card { padding:var(--space-4); } .page-heading { flex-direction:column; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AmendmentApprovalDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly approvals = inject(ApprovalApiService);
  private readonly amendments = inject(TravelAmendmentApiService);
  private readonly users = inject(UserApiService);
  private readonly auth = inject(AuthFacadeService);
  protected readonly stage: ApprovalStage = this.auth.roleHints().includes('ADMIN') ? 'ADMIN' : 'MANAGER';
  private readonly amendmentId = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly amendment = signal<TravelAmendmentResponse | null>(null);
  protected readonly request = signal<TravelRequestResponse | null>(null);
  protected readonly employee = signal<UserResponse | null>(null);
  protected readonly employeeError = signal<string | null>(null);
  protected readonly requestError = signal<string | null>(null);
  protected readonly review = signal<ApprovalReviewResponse | null>(null);
  protected readonly versions = signal<readonly TravelItineraryVersionResponse[]>([]);
  protected readonly versionsError = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly actorProfileLoaded = signal(this.auth.currentUser() !== null);
  protected readonly error = signal<string | null>(null);
  protected readonly decisionError = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly policy = computed(() => this.review()?.policyEvaluation ?? null);
  protected readonly originalSnapshot = computed(() => {
    const amendment = this.amendment();
    return this.versions().find((version) => version.revision === amendment?.baseRequestVersion)?.snapshot ?? null;
  });
  protected readonly changes = computed(() => this.computeChanges(this.originalSnapshot(), this.amendment()?.proposedItinerary ?? null));
  protected readonly managerRequestChanges = computed(() => this.computeRequestChanges(this.request(), this.amendment()?.proposedItinerary ?? null));
  protected readonly selfSubmission = computed(() => {
    const actorId = this.auth.currentUser()?.id;
    const createdBy = this.amendment()?.createdById;
    return actorId !== undefined && actorId === createdBy;
  });
  protected readonly canDecide = computed(() => {
    const item = this.amendment();
    if (!item || this.selfSubmission() || !this.actorProfileLoaded() || this.auth.currentUser() === null) return false;
    return this.stage === 'MANAGER'
      ? item.status === 'PENDING_MANAGER_APPROVAL'
      : item.status === 'PENDING_ADMIN_APPROVAL' && item.decisions.some((decision) => decision.stage === 'MANAGER' && decision.decision === 'APPROVED');
  });

  ngOnInit(): void {
    if (!this.auth.currentUser()) {
      this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => this.actorProfileLoaded.set(true),
        error: () => this.actorProfileLoaded.set(false),
      });
    }
    this.load();
  }

  protected load(): void {
    this.loading.set(true); this.error.set(null); this.decisionError.set(null); this.requestError.set(null);
    if (!Number.isSafeInteger(this.amendmentId) || this.amendmentId <= 0) { this.error.set('The amendment identifier is invalid.'); this.loading.set(false); return; }
    this.amendments.getById(this.amendmentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (item) => {
        this.amendment.set(item); this.loading.set(false);
        this.loadParentRequest(item.travelRequestId);
        if (this.stage === 'ADMIN') this.loadEmployee(item.createdById);
      },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load this amendment review.')); this.loading.set(false); },
    });
  }

  private loadParentRequest(requestId: number): void {
    if (this.stage === 'MANAGER') {
      this.approvals.managerDetails(requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (request) => { this.request.set(request); this.requestError.set(null); },
        error: (error: unknown) => this.requestError.set(apiErrorMessage(error, 'Parent request details are unavailable in this Manager scope.')),
      });
      return;
    }
    this.approvals.adminDetails(requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (review) => { this.review.set(review); this.request.set(review.request); this.requestError.set(null); },
      error: (error: unknown) => this.requestError.set(apiErrorMessage(error, 'Parent request context is unavailable.')),
    });
    this.amendments.listItineraryVersions(requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (versions) => { this.versions.set(versions); this.versionsError.set(null); },
      error: (error: unknown) => this.versionsError.set(apiErrorMessage(error, 'Effective itinerary history is unavailable.')),
    });
  }

  private loadEmployee(employeeId: number): void {
    this.users.getById(employeeId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (user) => { this.employee.set(user); this.employeeError.set(null); },
      error: (error: unknown) => this.employeeError.set(apiErrorMessage(error, 'Employee profile details are unavailable; the amendment provides only an employee ID.')),
    });
  }

  protected submitDecision(action: ApprovalAction, reason: string): void {
    if (this.saving() || !this.canDecide()) return;
    this.saving.set(true); this.decisionError.set(null); this.feedback.set(null);
    const body: TravelAmendmentDecisionRequest = { decision: action, reason: reason || null };
    const request$ = this.stage === 'MANAGER' ? this.amendments.managerDecision(this.amendmentId, body) : this.amendments.adminDecision(this.amendmentId, body);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (item) => {
        this.amendment.set(item); this.saving.set(false);
        if (this.stage === 'MANAGER' && action === 'APPROVE') this.feedback.set('Manager recommendation recorded. The amendment advances to Admin final review; the effective itinerary is unchanged.');
        else if (this.stage === 'ADMIN' && action === 'APPROVE') this.feedback.set('Admin approved the amendment. The backend applied the proposed itinerary as the new effective version.');
        else this.feedback.set(this.stage === 'MANAGER' ? 'Amendment rejected by Manager.' : 'Amendment rejected. The original effective itinerary remains in effect.');
        if (this.stage === 'ADMIN' && action === 'APPROVE') this.loadParentRequest(item.travelRequestId);
      },
      error: (error: unknown) => { this.saving.set(false); this.decisionError.set(apiErrorMessage(error, 'The amendment decision could not be recorded. Refresh and review the current status.')); },
    });
  }

  private computeChanges(original: TravelAmendmentSnapshot | null, proposed: TravelAmendmentSnapshot | null): readonly string[] {
    if (!original || !proposed) return [];
    const fields: readonly [string, string | number, string | number][] = [
      ['Destination', original.destination, proposed.destination], ['Purpose', original.purpose, proposed.purpose],
      ['Start date', original.startDate, proposed.startDate], ['End date', original.endDate, proposed.endDate],
      ['Trip time zone', original.tripTimezone, proposed.tripTimezone], ['Estimated budget', original.estimatedBudget, proposed.estimatedBudget],
      ['Currency', original.currency, proposed.currency], ['Travel class', original.travelClass, proposed.travelClass],
    ];
    const diffs = fields.filter(([, before, after]) => before !== after).map(([name, before, after]) => `${name}: ${before} → ${after}`);
    if (JSON.stringify(original.segments) !== JSON.stringify(proposed.segments)) diffs.push(`Travel segments: ${original.segments.length} → ${proposed.segments.length} item(s); details differ`);
    if (JSON.stringify(original.stays) !== JSON.stringify(proposed.stays)) diffs.push(`Stays: ${original.stays.length} → ${proposed.stays.length} item(s); details differ`);
    return diffs;
  }

  private computeRequestChanges(request: TravelRequestResponse | null, proposed: TravelAmendmentSnapshot | null): readonly string[] {
    if (!request || !proposed) return [];
    const fields: readonly [string, string | number, string | number][] = [
      ['Destination', request.destination, proposed.destination], ['Purpose', request.purpose, proposed.purpose],
      ['Start date', request.startDate, proposed.startDate], ['End date', request.endDate, proposed.endDate],
      ['Trip time zone', request.tripTimezone, proposed.tripTimezone], ['Estimated budget', request.estimatedBudget, proposed.estimatedBudget],
      ['Currency', request.currency, proposed.currency], ['Travel class', request.travelClass, proposed.travelClass],
    ];
    return fields.filter(([, before, after]) => before !== after).map(([name, before, after]) => `${name}: ${before} → ${after}`);
  }
}
