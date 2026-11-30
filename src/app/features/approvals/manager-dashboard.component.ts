import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { ApprovalStepResponse, TravelAmendmentResponse } from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';

@Component({
  selector: 'app-manager-dashboard',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <main class="manager-dashboard">
      <header class="hero">
        <div><p class="eyebrow">Manager workspace · Team travel</p><h1>Good day{{ name() ? ', ' + name() : '' }}</h1><p>Review your team's travel decisions and keep trips moving through the approval stages.</p></div>
        <a class="aurelis-btn aurelis-btn--primary" routerLink="/app/manager/approvals">Open team queue <span aria-hidden="true">→</span></a>
      </header>
      <section class="metrics" aria-label="Manager workload">
        <article class="metric metric--focus aurelis-card"><span>Travel approvals</span>@if (queue(); as data) { <strong>{{ data.totalElements }}</strong><small>assigned requests</small> } @else if (queueLoading()) { <small role="status">Loading queue…</small> } @else { <small>{{ queueError() || 'Queue count unavailable' }}</small> }</article>
        <article class="metric aurelis-card"><span>Amendment reviews</span>@if (amendments(); as data) { <strong>{{ data.items.length }}</strong><small>awaiting your review</small> } @else if (amendmentsLoading()) { <small role="status">Loading amendments…</small> } @else { <small>{{ amendmentsError() || 'Amendment count unavailable' }}</small> }</article>
        <article class="metric aurelis-card"><span>Decisions recorded</span>@if (history(); as data) { <strong>{{ data.totalElements }}</strong><small>in your Manager history</small> } @else if (historyLoading()) { <small role="status">Loading history…</small> } @else { <small>{{ historyError() || 'History count unavailable' }}</small> }</article>
      </section>
      <section class="work-grid">
        <article class="panel queue-panel aurelis-card">
          <div class="panel-heading"><div><p class="eyebrow">Action required</p><h2>Team travel approvals</h2></div><a routerLink="/app/manager/approvals">View all <span aria-hidden="true">→</span></a></div>
          @if (queueLoading()) { <p class="state" role="status">Loading assigned requests…</p> }
          @else if (queueError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ queueError() }} <button type="button" class="text-action" (click)="loadQueue()">Retry</button></div> }
          @else if (queue()?.items?.length) { <div class="trip-list">@for (trip of queue()!.items.slice(0, 5); track trip.id) { <a class="trip-row" [routerLink]="['/app/manager/approvals', trip.id]"><span class="trip-mark" aria-hidden="true">✦</span><span class="trip-copy"><strong>{{ trip.destination }}</strong><small>Request #{{ trip.id }} · {{ trip.startDate | date:'mediumDate' }} – {{ trip.endDate | date:'mediumDate' }}</small></span><span class="trip-budget">{{ trip.estimatedBudget | currency:trip.currency:'code':'1.0-0' }}</span><span class="stage">{{ trip.currentStage || 'MANAGER' }}</span><span class="chevron" aria-hidden="true">→</span></a> }</div> }
          @else { <div class="empty-state"><span class="empty-icon" aria-hidden="true">✓</span><h3>Your queue is clear</h3><p>New travel requests assigned to you will appear here. Approved requests move to Admin for the final decision.</p></div> }
        </article>
        <aside class="side-stack">
          <article class="panel aurelis-card">
            <div class="panel-heading"><div><p class="eyebrow">Itinerary changes</p><h2>Amendment reviews</h2></div><a routerLink="/app/manager/amendments">View all</a></div>
            @if (amendmentsLoading()) { <p class="state" role="status">Loading amendment requests…</p> }
            @else if (amendmentsError()) { <p class="error-copy" role="alert">{{ amendmentsError() }}</p> }
            @else if (amendments()?.items?.length) { @for (item of amendments()!.items.slice(0, 4); track item.id) { <a class="amendment-row" [routerLink]="['/app/manager/amendments', item.id]"><span><strong>{{ item.proposedItinerary.destination }}</strong><small>Request #{{ item.travelRequestId }} · {{ item.status.replaceAll('_',' ') }}</small></span><span aria-hidden="true">→</span></a> } }
            @else { <p class="state">No amendment reviews are waiting.</p> }
          </article>
          <article class="panel history-panel aurelis-card">
            <div class="panel-heading"><div><p class="eyebrow">Your activity</p><h2>Recent decisions</h2></div><a routerLink="/app/manager/history">History</a></div>
            @if (historyLoading()) { <p class="state" role="status">Loading decision history…</p> }
            @else if (historyError()) { <p class="error-copy" role="alert">{{ historyError() }}</p> }
            @else if (history()?.items?.length) { @for (step of history()!.items.slice(0, 4); track step.id) { <div class="decision-row"><span class="decision-dot" [class.decision-dot--approved]="step.status === 'APPROVED'" [class.decision-dot--rejected]="step.status === 'REJECTED'"></span><span><strong>Request #{{ step.travelRequestId }}</strong><small>{{ step.status.replaceAll('_',' ') }} · {{ step.decisionAt ? (step.decisionAt | date:'mediumDate') : 'Decision recorded' }}</small></span></div> } }
            @else { <p class="state">Your completed decisions will appear here.</p> }
          </article>
        </aside>
      </section>
      <p class="workflow-note"><span aria-hidden="true">ⓘ</span> Your approval advances a request to the Admin final decision stage. Manager approval does not issue the final travel authorization.</p>
    </main>
  `,
  styles: [`
    :host{display:block}.manager-dashboard{--accent:#42d3b2;display:grid;gap:var(--space-5);max-width:86rem;min-width:0}.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-4);padding:clamp(1.3rem,3vw,2.2rem);border:1px solid color-mix(in srgb,var(--accent) 24%,var(--glass-border));border-radius:var(--radius-xl);background:radial-gradient(ellipse at 80% -50%,color-mix(in srgb,var(--accent) 20%,transparent),transparent 60%),var(--glass-bg-elevated)}h1,h2,h3,p{margin:0}.hero h1{color:var(--text-primary);font-size:clamp(1.8rem,4vw,2.8rem);letter-spacing:-.04em}.hero>div>p:last-child{max-width:42rem;margin-top:var(--space-2);color:var(--text-secondary);line-height:1.55}.eyebrow{margin-bottom:var(--space-2);color:var(--accent);font-size:var(--text-xs);font-weight:750;letter-spacing:.12em;text-transform:uppercase}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-3)}.metric{display:grid;gap:.35rem;min-height:7rem;padding:var(--space-4);border-radius:var(--radius-lg)}.metric>span,.metric small{color:var(--text-secondary);font-size:var(--text-sm)}.metric strong{color:var(--text-primary);font-size:2rem;line-height:1}.metric--focus{border-color:color-mix(in srgb,var(--accent) 38%,var(--glass-border))}.work-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(19rem,1fr);gap:var(--space-4);align-items:start}.side-stack{display:grid;gap:var(--space-4)}.panel{min-width:0;padding:var(--space-5);border-radius:var(--radius-xl)}.panel-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);margin-bottom:var(--space-4)}.panel-heading h2{color:var(--text-primary);font-size:var(--text-lg)}.panel-heading .eyebrow{margin-bottom:.25rem}.panel-heading>a{color:var(--accent);font-size:var(--text-sm);font-weight:650;text-decoration:none;white-space:nowrap}.trip-list{display:grid}.trip-row{display:grid;grid-template-columns:2.5rem minmax(0,1fr) auto auto 1rem;align-items:center;gap:var(--space-3);padding:var(--space-3) 0;border-top:1px solid var(--grid-line);color:inherit;text-decoration:none}.trip-row:hover,.amendment-row:hover{background:var(--glass-bg)}.trip-mark{display:grid;place-items:center;width:2.25rem;height:2.25rem;border-radius:.75rem;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent)}.trip-copy,.trip-copy small,.amendment-row>span:first-child,.amendment-row small,.decision-row>span:last-child,.decision-row small{display:block;min-width:0}.trip-copy strong,.amendment-row strong,.decision-row strong{color:var(--text-primary);font-size:var(--text-sm)}.trip-copy small,.amendment-row small,.decision-row small{margin-top:.25rem;color:var(--text-muted);font-size:var(--text-xs);line-height:1.4}.trip-budget{color:var(--text-primary);font-size:var(--text-sm);font-weight:650;white-space:nowrap}.stage{padding:.3rem .55rem;border:1px solid var(--glass-border);border-radius:99px;color:var(--text-secondary);font-size:.65rem;white-space:nowrap}.chevron{color:var(--accent)}.amendment-row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:var(--space-3) 0;border-top:1px solid var(--grid-line);color:var(--accent);text-decoration:none}.decision-row{display:flex;align-items:center;gap:var(--space-3);padding:.65rem 0;border-top:1px solid var(--grid-line)}.decision-dot{flex:none;width:.6rem;height:.6rem;border-radius:50%;background:#9aa5b5}.decision-dot--approved{background:#35c996}.decision-dot--rejected{background:#ef6875}.empty-state{display:grid;justify-items:center;gap:.55rem;padding:clamp(2rem,5vw,3.5rem) var(--space-4);border-top:1px solid var(--grid-line);text-align:center}.empty-icon{display:grid;place-items:center;width:2.5rem;height:2.5rem;border-radius:50%;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent)}.empty-state h3{color:var(--text-primary);font-size:var(--text-base)}.empty-state p,.state,.error-copy{max-width:35rem;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.state{margin:.5rem 0}.error-copy{color:var(--color-danger,#ef6875)}.text-action{margin-left:.3rem;border:0;background:none;color:var(--accent);text-decoration:underline;cursor:pointer}.workflow-note{display:flex;gap:.65rem;padding:var(--space-3) var(--space-4);border:1px solid color-mix(in srgb,var(--accent) 25%,var(--glass-border));border-radius:var(--radius-lg);color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.workflow-note span{color:var(--accent)}@media(max-width:850px){.work-grid{grid-template-columns:1fr}.side-stack{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:640px){.hero{align-items:stretch;flex-direction:column}.hero>a{align-self:flex-start}.metrics{grid-template-columns:1fr}.metric{min-height:0}.side-stack{grid-template-columns:1fr}.trip-row{grid-template-columns:2.25rem minmax(0,1fr) auto}.stage,.chevron{display:none}.panel{padding:var(--space-4)}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagerDashboardComponent implements OnInit {
  private readonly api = inject(ApprovalApiService);
  private readonly amendmentApi = inject(TravelAmendmentApiService);
  private readonly auth = inject(AuthFacadeService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly name = () => this.auth.currentUser()?.displayName.split(' ')[0] ?? '';
  protected readonly queue = signal<PageResponse<TravelRequestResponse> | null>(null);
  protected readonly history = signal<PageResponse<ApprovalStepResponse> | null>(null);
  protected readonly amendments = signal<{ items: readonly TravelAmendmentResponse[] } | null>(null);
  protected readonly queueLoading = signal(true);
  protected readonly historyLoading = signal(true);
  protected readonly amendmentsLoading = signal(true);
  protected readonly queueError = signal<string | null>(null);
  protected readonly historyError = signal<string | null>(null);
  protected readonly amendmentsError = signal<string | null>(null);
  ngOnInit(): void { this.loadQueue(); this.loadHistory(); this.loadAmendments(); }
  protected loadQueue(): void { this.queueLoading.set(true); this.queueError.set(null); this.api.managerQueue(0, 5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.queue.set(value);this.queueLoading.set(false);},error: error => {this.queueError.set(apiErrorMessage(error,'Unable to load assigned team requests.'));this.queueLoading.set(false);}}); }
  private loadHistory(): void { this.historyLoading.set(true); this.api.managerHistory(0, 5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.history.set(value);this.historyLoading.set(false);},error: error => {this.historyError.set(apiErrorMessage(error,'Unable to load your decision history.'));this.historyLoading.set(false);}}); }
  private loadAmendments(): void { this.amendmentsLoading.set(true); this.amendmentApi.managerQueue().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next: value => {this.amendments.set(value);this.amendmentsLoading.set(false);},error: error => {this.amendmentsError.set(apiErrorMessage(error,'Unable to load amendment reviews.'));this.amendmentsLoading.set(false);}}); }
}
