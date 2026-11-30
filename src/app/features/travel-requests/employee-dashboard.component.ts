import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { AuditApiService } from '../../core/services/audit-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { ReimbursementResponse } from '../../shared/models/dashboard.model';
import { AuditEventResponse } from '../../shared/models/audit.model';
import { ExpenseClaimResponse } from '../../shared/models/expense.model';
import { TravelRequestSummaryResponse } from '../../shared/models/travel-request.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <main class="employee-dashboard">
      <header class="hero"><div class="hero-copy"><p class="eyebrow">Your travel workspace</p><h1>Welcome{{ firstName() ? ', ' + firstName() : '' }}<span>.</span></h1><p>Plan your next trip, track approvals, and keep travel details and expenses together.</p></div><a class="aurelis-btn aurelis-btn--primary" routerLink="/app/employee/travel-requests/new"><span aria-hidden="true">＋</span> New travel request</a></header>
      <section class="workspace-grid" aria-label="Your travel and expenses">
        <article class="trips-panel aurelis-card">
          <div class="panel-heading"><div><p class="eyebrow">Travel desk</p><h2>My travel requests</h2><p>Track each trip through the approval workflow.</p></div><a routerLink="/app/employee/travel-requests">All requests <span aria-hidden="true">→</span></a></div>
          @if (travelLoading()) { <p class="state" role="status">Loading your trips…</p> }
          @else if (travelError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ travelError() }} <button class="text-action" type="button" (click)="loadTravel()">Retry</button></div> }
          @else if (travel()?.items?.length) { <div class="trip-list">@for (trip of travel()!.items; track trip.id) { <a class="trip-card" [routerLink]="['/app/employee/travel-requests',trip.id]"><span class="destination-icon" aria-hidden="true">✦</span><span class="trip-main"><strong>{{ trip.destination }}</strong><small>{{ trip.startDate | date:'mediumDate' }} – {{ trip.endDate | date:'mediumDate' }}</small><span class="trip-meta"><span class="status-pill" [class.status-pill--approved]="trip.status === 'APPROVED'" [class.status-pill--rejected]="trip.status === 'REJECTED'">{{ trip.status.replaceAll('_',' ') }}</span>@if (trip.currentStage) { <span>At {{ trip.currentStage }}</span> }</span></span><span class="trip-estimate">{{ trip.estimatedBudget | currency:trip.currency:'code':'1.0-0' }}<small>estimated</small></span><span class="arrow" aria-hidden="true">→</span></a> }</div> }
          @else { <div class="empty-state"><span aria-hidden="true">✦</span><h3>Your next trip starts here</h3><p>Create a travel request to begin the Manager and Admin approval process.</p><a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/employee/travel-requests/new">Create travel request</a></div> }
          <div class="trip-footer"><span>@if (travel(); as data) { {{ data.totalElements }} total request(s) } @else { Personal travel data only }</span><a routerLink="/app/employee/itinerary">Open itinerary planner <span aria-hidden="true">→</span></a></div>
        </article>
        <aside class="personal-stack">
          <article class="quick-card aurelis-card"><div class="quick-card__heading"><span class="quick-icon quick-icon--blue" aria-hidden="true">⌁</span><div><p class="eyebrow">Trip preparation</p><h2>Itineraries</h2></div></div><p>Manage flight and stay details from your travel request. Approved trips retain their itinerary snapshots.</p><a routerLink="/app/employee/itinerary">View my trips <span aria-hidden="true">→</span></a></article>
          <article class="quick-card quick-card--expense aurelis-card"><div class="quick-card__heading"><span class="quick-icon quick-icon--amber" aria-hidden="true">₹</span><div><p class="eyebrow">Expense desk</p><h2>My expenses</h2></div></div>@if (claimsLoading()) { <p class="state" role="status">Loading claims…</p> } @else if (claimsError()) { <p class="error-copy" role="alert">{{ claimsError() }}</p> } @else if (claims(); as data) { <strong class="quick-count">{{ data.totalElements }}<small> claims</small></strong><p>Draft and submitted claims for your trips.</p> }<a routerLink="/app/employee/expenses">Open expense claims <span aria-hidden="true">→</span></a></article>
          <article class="quick-card quick-card--paid aurelis-card"><div class="quick-card__heading"><span class="quick-icon quick-icon--green" aria-hidden="true">✓</span><div><p class="eyebrow">Payments</p><h2>Reimbursements</h2></div></div>@if (reimbursementsLoading()) { <p class="state" role="status">Loading payments…</p> } @else if (reimbursementsError()) { <p class="error-copy" role="alert">{{ reimbursementsError() }}</p> } @else if (reimbursements(); as data) { <strong class="quick-count">{{ data.totalElements }}<small> recorded</small></strong><p>Payment records returned for your account.</p> }<a routerLink="/app/employee/reimbursements">View reimbursements <span aria-hidden="true">→</span></a></article>
        </aside>
      </section>
      <section class="journey-strip aurelis-glass-subtle" aria-label="Travel request workflow"><span class="journey-step journey-step--active"><i>1</i> Request</span><span class="journey-line"></span><span class="journey-step"><i>2</i> Manager review</span><span class="journey-line"></span><span class="journey-step"><i>3</i> Admin decision</span><span class="journey-line"></span><span class="journey-step"><i>4</i> Prepare itinerary</span></section>
      @if (claims()?.items?.length) { <section class="claim-preview aurelis-card"><div class="panel-heading"><div><p class="eyebrow">Expense activity</p><h2>Recent claims</h2></div><a routerLink="/app/employee/expenses">View all <span aria-hidden="true">→</span></a></div><div class="claim-grid">@for (claim of claims()!.items.slice(0,3); track claim.id) { <a class="claim-card" [routerLink]="['/app/employee/expenses',claim.id]"><span><strong>Claim #{{ claim.id }}</strong><small>Trip request #{{ claim.travelRequestId }}</small></span><b>{{ claim.totalAmount | currency:claim.currency:'code':'1.2-2' }}</b><span class="status-pill">{{ claim.status.replaceAll('_',' ') }}</span></a> }</div></section> }
      <section class="activity-panel aurelis-card"><div class="panel-heading"><div><p class="eyebrow">Personal timeline</p><h2>Recent activity</h2><p>Events recorded for your account.</p></div></div>
        @if (activityLoading()) { <p class="state" role="status">Loading recent activity…</p> }
        @else if (activityError()) { <p class="error-copy" role="alert">{{ activityError() }}</p> }
        @else if (activity()?.length) { @for (event of activity()!.slice(0,4); track event.id) { <div class="activity-row"><span aria-hidden="true"></span><strong>{{ event.eventType.replaceAll('_',' ') }}</strong><small>{{ event.entityType }} #{{ event.entityId }}</small><time>{{ event.occurredAt | date:'medium' }}</time></div> } }
        @else { <p class="state">No personal activity events are currently available.</p> }
      </section>
    </main>
  `,
  styles: [`
    :host{display:block}.employee-dashboard{--accent:#70aaff;display:grid;gap:var(--space-5);max-width:86rem;min-width:0}.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-4);overflow:hidden;padding:clamp(1.5rem,4vw,2.8rem);border:1px solid color-mix(in srgb,var(--accent) 26%,var(--glass-border));border-radius:var(--radius-xl);background:radial-gradient(ellipse at 80% -60%,color-mix(in srgb,var(--accent) 25%,transparent),transparent 62%),var(--glass-bg-elevated)}h1,h2,h3,p{margin:0}.hero h1{color:var(--text-primary);font-size:clamp(2rem,4.5vw,3.15rem);letter-spacing:-.05em}.hero h1 span{color:var(--accent)}.hero-copy>p:last-child{max-width:42rem;margin-top:var(--space-2);color:var(--text-secondary);line-height:1.55}.eyebrow{margin-bottom:var(--space-2);color:var(--accent);font-size:var(--text-xs);font-weight:750;letter-spacing:.12em;text-transform:uppercase}.workspace-grid{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(18rem,1fr);gap:var(--space-4);align-items:start}.trips-panel,.claim-preview{min-width:0;padding:var(--space-5);border-radius:var(--radius-xl)}.panel-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);margin-bottom:var(--space-4)}.panel-heading h2,.quick-card h2{color:var(--text-primary);font-size:var(--text-lg)}.panel-heading .eyebrow{margin-bottom:.2rem}.panel-heading p:not(.eyebrow){margin-top:.25rem;color:var(--text-secondary);font-size:var(--text-sm)}.panel-heading>a,.quick-card>a,.trip-footer>a{color:var(--accent);font-size:var(--text-sm);font-weight:650;text-decoration:none;white-space:nowrap}.trip-list{display:grid}.trip-card{display:grid;grid-template-columns:2.6rem minmax(0,1fr) auto 1rem;align-items:center;gap:var(--space-3);padding:var(--space-3) 0;border-top:1px solid var(--grid-line);color:inherit;text-decoration:none}.trip-card:hover,.claim-card:hover{background:var(--glass-bg)}.destination-icon{display:grid;place-items:center;width:2.35rem;height:2.35rem;border:1px solid color-mix(in srgb,var(--accent) 20%,var(--glass-border));border-radius:.8rem;background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent)}.trip-main{display:grid;gap:.28rem;min-width:0}.trip-main>strong,.claim-card strong{color:var(--text-primary);font-size:var(--text-sm)}.trip-main>small,.trip-estimate small,.claim-card small{color:var(--text-muted);font-size:var(--text-xs)}.trip-meta{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;color:var(--text-secondary);font-size:var(--text-xs)}.status-pill{display:inline-flex;padding:.25rem .55rem;border:1px solid var(--glass-border);border-radius:99px;color:var(--text-secondary);font-size:.65rem}.status-pill--approved{border-color:#35c99655;color:#48d3a0}.status-pill--rejected{border-color:#ed697555;color:#ed7b84}.trip-estimate{display:grid;justify-items:end;color:var(--text-primary);font-size:var(--text-sm);font-weight:650;white-space:nowrap}.trip-estimate small{font-weight:400}.arrow{color:var(--accent)}.trip-footer{display:flex;justify-content:space-between;gap:var(--space-3);padding-top:var(--space-3);border-top:1px solid var(--grid-line);color:var(--text-muted);font-size:var(--text-xs)}.personal-stack{display:grid;gap:var(--space-3)}.quick-card{display:grid;gap:var(--space-2);padding:var(--space-4);border-radius:var(--radius-lg)}.quick-card__heading{display:flex;align-items:center;gap:var(--space-3)}.quick-card__heading .eyebrow{margin:0 0 .2rem}.quick-icon{display:grid;place-items:center;width:2.5rem;height:2.5rem;border-radius:.8rem;font-weight:750}.quick-icon--blue{background:#70aaff20;color:#70aaff}.quick-icon--amber{background:#f0b84b20;color:#f0b84b}.quick-icon--green{background:#35c99620;color:#35c996}.quick-card>p{color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.quick-count{color:var(--text-primary);font-size:1.5rem}.quick-count small{color:var(--text-muted);font-size:var(--text-xs);font-weight:400}.journey-strip{display:flex;align-items:center;gap:.75rem;overflow:auto;padding:var(--space-4);border-radius:var(--radius-lg)}.journey-step{display:flex;align-items:center;gap:.5rem;color:var(--text-muted);font-size:var(--text-xs);white-space:nowrap}.journey-step i{display:grid;place-items:center;width:1.55rem;height:1.55rem;border:1px solid var(--glass-border);border-radius:50%;font-style:normal}.journey-step--active{color:var(--accent)}.journey-step--active i{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent)}.journey-line{flex:1;min-width:1rem;height:1px;background:var(--grid-line)}.claim-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-3)}.claim-card{display:grid;gap:.7rem;padding:var(--space-3);border:1px solid var(--glass-border);border-radius:var(--radius-lg);color:inherit;text-decoration:none}.claim-card>span:first-child{display:grid;gap:.25rem}.claim-card>b{color:var(--text-primary);font-size:var(--text-sm)}.empty-state{display:grid;justify-items:center;gap:.6rem;padding:2.5rem var(--space-4);border-top:1px solid var(--grid-line);text-align:center}.empty-state>span{display:grid;place-items:center;width:2.5rem;height:2.5rem;border-radius:50%;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent)}.empty-state h3{color:var(--text-primary)}.empty-state p,.state,.error-copy{max-width:30rem;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.error-copy{color:var(--color-danger,#ef6875)}.text-action{border:0;background:none;color:var(--accent);text-decoration:underline;cursor:pointer}@media(max-width:900px){.workspace-grid{grid-template-columns:1fr}.personal-stack{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:680px){.hero{align-items:stretch;flex-direction:column}.hero>a{align-self:flex-start}.workspace-grid{grid-template-columns:1fr}.personal-stack,.claim-grid{grid-template-columns:1fr}.trips-panel,.claim-preview{padding:var(--space-4)}.trip-card{grid-template-columns:2.3rem minmax(0,1fr) auto}.trip-estimate,.arrow{display:none}.trip-footer{align-items:flex-start;flex-direction:column}.journey-strip{align-items:flex-start}.journey-line{min-width:1.25rem}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDashboardComponent implements OnInit {
  private readonly travelApi = inject(TravelRequestApiService);
  private readonly auditApi = inject(AuditApiService);
  private readonly expenseApi = inject(ExpenseApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthFacadeService);
  protected readonly firstName = () => this.auth.currentUser()?.displayName.split(' ')[0] ?? '';
  protected readonly travel = signal<PageResponse<TravelRequestSummaryResponse> | null>(null);
  protected readonly claims = signal<PageResponse<ExpenseClaimResponse> | null>(null);
  protected readonly reimbursements = signal<PageResponse<ReimbursementResponse> | null>(null);
  protected readonly activity = signal<readonly AuditEventResponse[] | null>(null);
  protected readonly travelLoading = signal(true);
  protected readonly claimsLoading = signal(true);
  protected readonly reimbursementsLoading = signal(true);
  protected readonly travelError = signal<string | null>(null);
  protected readonly claimsError = signal<string | null>(null);
  protected readonly reimbursementsError = signal<string | null>(null);
  protected readonly activityLoading = signal(true);
  protected readonly activityError = signal<string | null>(null);
  ngOnInit(): void { this.loadTravel(); this.loadClaims(); this.loadReimbursements(); this.loadActivity(); }
  protected loadTravel(): void { this.travelLoading.set(true); this.travelError.set(null); this.travelApi.listMine(0,5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.travel.set(value);this.travelLoading.set(false);},error: error => {this.travelError.set(apiErrorMessage(error,'Unable to load your travel requests.'));this.travelLoading.set(false);}}); }
  private loadClaims(): void { this.expenseApi.listMyClaims(0,5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.claims.set(value);this.claimsLoading.set(false);},error: error => {this.claimsError.set(apiErrorMessage(error,'Unable to load your expense claims.'));this.claimsLoading.set(false);}}); }
  private loadReimbursements(): void { this.expenseApi.listMyReimbursements(0,5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.reimbursements.set(value);this.reimbursementsLoading.set(false);},error: error => {this.reimbursementsError.set(apiErrorMessage(error,'Unable to load your reimbursement history.'));this.reimbursementsLoading.set(false);}}); }
  private loadActivity(): void {
    const user = this.auth.currentUser();
    if (user) { this.fetchActivity(user.id); return; }
    this.auth.loadProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (profile) => this.fetchActivity(profile.id),
      error: (error: unknown) => { this.activityError.set(apiErrorMessage(error, 'Unable to load your profile activity.')); this.activityLoading.set(false); },
    });
  }
  private fetchActivity(actorId: number): void {
    this.auditApi.actorTimeline(actorId, 0, 4).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.activity.set(response.items); this.activityLoading.set(false); },
      error: (error: unknown) => { this.activityError.set(apiErrorMessage(error, 'Unable to load your profile activity.')); this.activityLoading.set(false); },
    });
  }
}
