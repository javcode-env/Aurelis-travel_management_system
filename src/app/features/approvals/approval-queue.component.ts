import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { ApprovalStepResponse, TravelAmendmentResponse } from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { ApprovalStage } from './shared/approval-decision-form.component';
import { ApprovalLoadingStateComponent } from './shared/approval-loading-state.component';

type QueueKind = 'TRAVEL' | 'AMENDMENT';

@Component({
  selector: 'app-approval-queue',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ApprovalLoadingStateComponent],
  template: `
    <section class="approval-page">
      <header class="approval-page__header">
        <div>
          <p class="eyebrow">Aurelis Travel · {{ stage === 'MANAGER' ? 'Manager workspace' : 'Admin workspace' }}</p>
          <h1>{{ kind === 'TRAVEL' ? (stage === 'MANAGER' ? 'Team travel approvals' : 'Final travel approvals') : 'Amendment reviews' }}</h1>
          <p class="intro">{{ kind === 'TRAVEL' ? (stage === 'MANAGER' ? 'Review requests assigned to your team.' : 'Review travel requests after Manager approval.') : (stage === 'MANAGER' ? 'Review assigned team itinerary proposals. Your approval advances the amendment to Admin.' : 'Complete the final review of amendments recommended by a Manager.') }}</p>
        </div>
        <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="reload()" [disabled]="loading()">Refresh</button>
      </header>

      @if (error()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error() }}</div> }

      @if (loading()) {
        <app-approval-loading-state label="Loading approval queue" />
      } @else if (kind === 'TRAVEL') {
        @if (travelQueue()?.items?.length) {
          <section class="queue-card aurelis-card" aria-labelledby="queue-heading">
            <div class="queue-card__heading"><div><h2 id="queue-heading">{{ stage === 'MANAGER' ? 'Assigned team queue' : 'Manager-approved queue' }}</h2><p>{{ travelQueue()?.totalElements }} request(s)</p></div><span class="queue-stage">{{ stage === 'MANAGER' ? 'Manager stage' : 'Admin final stage' }}</span></div>
            <div class="table-scroll" role="region" aria-label="Travel approval requests" tabindex="0">
              <table>
                <thead><tr><th>Employee</th><th>Destination & purpose</th><th>Travel dates</th><th>Budget</th><th>Status</th><th><span class="sr-only">Open request</span></th></tr></thead>
                <tbody>
                  @for (request of travelQueue()!.items; track request.id) {
                    <tr>
                      <td>Employee #{{ request.employeeId }}</td>
                      <td><strong>{{ request.destination }}</strong><small>{{ request.purpose }}</small></td>
                      <td>{{ request.startDate | date:'mediumDate' }} – {{ request.endDate | date:'mediumDate' }}</td>
                      <td>{{ request.estimatedBudget | currency:request.currency:'code':'1.0-2' }}</td>
                      <td><span class="status-pill">{{ request.status.replaceAll('_', ' ') }}</span></td>
                      <td><a class="aurelis-btn aurelis-btn--ghost open-link" [routerLink]="[request.id]">Review</a></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="pagination"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="previousPage()" [disabled]="page() === 0 || loading()">Previous</button><span>Page {{ (travelQueue()?.page ?? 0) + 1 }} of {{ travelQueue()?.totalPages || 1 }}</span><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="nextPage()" [disabled]="!travelQueue() || page() + 1 >= travelQueue()!.totalPages || loading()">Next</button></div>
          </section>
        } @else if (!error()) {
          <section class="empty-card aurelis-card"><span class="empty-card__icon" aria-hidden="true">✓</span><h2>Queue is clear</h2><p>{{ stage === 'MANAGER' ? 'There are no requests awaiting your team decision.' : 'There are no Manager-approved requests awaiting final review.' }}</p></section>
        }
      } @else {
        @if (amendments().length) {
          <section class="amendment-grid" aria-label="Amendment review queue">
            @for (amendment of amendments(); track amendment.id) {
              <article class="amendment-card aurelis-card">
                <div class="amendment-card__top"><span class="status-pill">{{ amendment.status.replaceAll('_', ' ') }}</span><small>Amendment #{{ amendment.id }} · Request #{{ amendment.travelRequestId }}</small></div>
                <h2>{{ amendment.proposedItinerary.destination }}</h2>
                <p>{{ amendment.reason }}</p>
                <dl><div><dt>Submitted</dt><dd>{{ amendment.submittedAt ? (amendment.submittedAt | date:'medium') : '—' }}</dd></div><div><dt>Employee</dt><dd>Employee #{{ amendment.createdById }}</dd></div><div><dt>Proposed dates</dt><dd>{{ amendment.proposedItinerary.startDate | date:'mediumDate' }} – {{ amendment.proposedItinerary.endDate | date:'mediumDate' }}</dd></div></dl>
                <a class="aurelis-btn aurelis-btn--primary" [routerLink]="['/app/amendment-approvals', amendment.id]">Review amendment</a>
              </article>
            }
          </section>
        } @else if (!error()) {
          <section class="empty-card aurelis-card"><span class="empty-card__icon" aria-hidden="true">✓</span><h2>No amendments to review</h2><p>Assigned amendments awaiting this approval stage will appear here.</p></section>
        }
      }

      @if (kind === 'TRAVEL') {
        <section class="history-card aurelis-card" aria-labelledby="history-heading">
          <div class="history-card__heading"><div><p class="eyebrow">Completed actions</p><h2 id="history-heading">{{ stage }} decision history</h2></div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="loadHistory()" [disabled]="historyLoading()">Refresh history</button></div>
          @if (historyError()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ historyError() }}</div> }
          @else if (historyLoading()) { <p class="state-copy" role="status">Loading decision history…</p> }
          @else if (history()?.items?.length) {
            <div class="table-scroll" role="region" aria-label="Approval decision history" tabindex="0"><table><thead><tr><th>Request</th><th>Stage</th><th>Decision</th><th>Comments</th><th>Date</th></tr></thead><tbody>@for (step of history()!.items; track step.id) { <tr><td>#{{ step.travelRequestId }}</td><td>{{ step.stage }}</td><td><span class="status-pill">{{ step.status }}</span></td><td>{{ step.decisionComment || '—' }}</td><td>{{ step.decisionAt ? (step.decisionAt | date:'medium') : '—' }}</td></tr> }</tbody></table></div>
          } @else { <p class="state-copy">No completed decisions are available in this history.</p> }
        </section>
      }
    </section>
  `,
  styles: [`
    .approval-page { display: grid; gap: var(--space-5); max-width: 78rem; }
    .approval-page__header,.queue-card__heading,.history-card__heading { display:flex; align-items:flex-start; justify-content:space-between; gap:var(--space-4); }
    h1 { margin:0; color:var(--text-primary); font-size:clamp(1.6rem,3vw,var(--text-2xl)); }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-lg); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    .intro,.queue-card__heading p,.state-copy { margin:var(--space-2) 0 0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.5; }
    .queue-card,.history-card { min-width:0; padding:var(--space-5); border-radius:var(--radius-xl); }
    .queue-stage,.status-pill { display:inline-flex; align-items:center; width:max-content; max-width:100%; padding:.35rem .65rem; border:1px solid var(--glass-border-strong); border-radius:999px; color:var(--text-secondary); font-size:var(--text-xs); white-space:nowrap; }
    .table-scroll { width:100%; overflow:auto; margin-top:var(--space-4); border:1px solid var(--glass-border); border-radius:var(--radius-lg); }
    table { width:100%; min-width:760px; border-collapse:collapse; text-align:left; }
    th,td { padding:.8rem .9rem; border-bottom:1px solid var(--grid-line); color:var(--text-secondary); font-size:var(--text-sm); vertical-align:top; }
    th { color:var(--text-muted); font-size:var(--text-xs); font-weight:700; text-transform:uppercase; letter-spacing:.04em; }
    td strong,td small { display:block; } td strong { color:var(--text-primary); } td small { max-width:24rem; margin-top:.2rem; color:var(--text-muted); line-height:1.45; }
    tr:last-child td { border-bottom:0; }
    .open-link { padding:.5rem .75rem; text-decoration:none; white-space:nowrap; }
    .pagination { display:flex; align-items:center; justify-content:flex-end; gap:var(--space-3); margin-top:var(--space-4); color:var(--text-muted); font-size:var(--text-sm); }
    .amendment-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); gap:var(--space-4); }
    .amendment-card { display:grid; align-content:start; gap:var(--space-3); min-width:0; padding:var(--space-5); border-radius:var(--radius-xl); }
    .amendment-card__top { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-2); color:var(--text-muted); font-size:var(--text-xs); }
    .amendment-card h2 { font-size:var(--text-lg); } .amendment-card p { margin:0; color:var(--text-secondary); white-space:pre-wrap; overflow-wrap:anywhere; }
    .amendment-card dl { display:grid; gap:var(--space-2); margin:0; } .amendment-card dt { color:var(--text-muted); font-size:var(--text-xs); } .amendment-card dd { margin:var(--space-1) 0 0; color:var(--text-primary); font-size:var(--text-sm); }
    .amendment-card a { justify-self:start; text-decoration:none; }
    .history-card__heading { align-items:center; margin-bottom:var(--space-3); }
    .empty-card { display:grid; justify-items:center; gap:var(--space-2); padding:clamp(2rem,6vw,4rem); border-radius:var(--radius-xl); text-align:center; }
    .empty-card__icon { display:grid; place-items:center; width:2.5rem; height:2.5rem; border-radius:50%; background:var(--glass-bg-elevated); color:var(--brand-primary); }
    .empty-card p { margin:0; color:var(--text-secondary); font-size:var(--text-sm); }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
    @media (max-width:640px) { .approval-page__header,.queue-card__heading,.history-card__heading { flex-direction:column; align-items:stretch; } .queue-card,.history-card { padding:var(--space-4); } .pagination { justify-content:space-between; } .pagination .aurelis-btn { padding:.65rem .8rem; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalQueueComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly approvalApi = inject(ApprovalApiService);
  private readonly amendmentApi = inject(TravelAmendmentApiService);
  private readonly auth = inject(AuthFacadeService);

  protected readonly kind: QueueKind = this.route.snapshot.data['kind'] === 'AMENDMENT' ? 'AMENDMENT' : 'TRAVEL';
  protected readonly stage: ApprovalStage = (this.route.snapshot.data['stage'] as ApprovalStage | undefined)
    ?? (this.auth.roleHints().includes('ADMIN') ? 'ADMIN' : 'MANAGER');
  protected readonly page = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly travelQueue = signal<PageResponse<TravelRequestResponse> | null>(null);
  protected readonly amendments = signal<readonly TravelAmendmentResponse[]>([]);
  protected readonly historyLoading = signal(false);
  protected readonly historyError = signal<string | null>(null);
  protected readonly history = signal<PageResponse<ApprovalStepResponse> | null>(null);

  ngOnInit(): void { this.reload(); }

  protected reload(): void {
    this.error.set(null);
    this.loading.set(true);
    if (this.kind === 'TRAVEL') {
      const request$ = this.stage === 'MANAGER' ? this.approvalApi.managerQueue(this.page()) : this.approvalApi.adminQueue(this.page());
      request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (data) => { this.travelQueue.set(data); this.loading.set(false); this.loadHistory(); },
        error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load the approval queue.')); this.loading.set(false); this.loadHistory(); },
      });
    } else {
      const request$ = this.stage === 'MANAGER' ? this.amendmentApi.managerQueue() : this.amendmentApi.adminQueue();
      request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (data) => { this.amendments.set(data.items); this.loading.set(false); },
        error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load amendment reviews.')); this.loading.set(false); },
      });
    }
  }

  protected loadHistory(): void {
    if (this.kind !== 'TRAVEL') return;
    this.historyLoading.set(true);
    this.historyError.set(null);
    const request$ = this.stage === 'MANAGER' ? this.approvalApi.managerHistory() : this.approvalApi.adminHistory();
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => { this.history.set(data); this.historyLoading.set(false); },
      error: (error: unknown) => { this.historyError.set(apiErrorMessage(error, 'Unable to load decision history.')); this.historyLoading.set(false); },
    });
  }

  protected previousPage(): void { if (this.page() > 0) { this.page.update((value) => value - 1); this.reload(); } }
  protected nextPage(): void { if (this.travelQueue() && this.page() + 1 < this.travelQueue()!.totalPages) { this.page.update((value) => value + 1); this.reload(); } }
}
