import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FinanceApiService } from '../../../core/services/finance-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { PageResponse } from '../../../shared/models/api.model';
import { AuditEventResponse } from '../../../shared/models/audit.model';

@Component({
  selector: 'app-finance-expense-history',
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="history-page">
      <header><div><p class="eyebrow">Finance workspace</p><h1>Expense decision history</h1><p>Completed expense decisions returned by the Finance audit endpoint.</p></div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page())" [disabled]="loading()">Refresh</button></header>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="load(page())">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading Finance history...</div> }
      @else if (history()?.items?.length) {
        <section class="history-card aurelis-card"><div class="table-scroll" role="region" aria-label="Finance expense decision history" tabindex="0"><table><thead><tr><th>Date</th><th>Event</th><th>Claim</th><th>Actor</th><th>Status change</th><th>Correlation</th></tr></thead><tbody>@for (event of history()!.items; track event.id) { <tr><td>{{ event.occurredAt | date:'medium' }}</td><td><strong>{{ event.eventType }}</strong><small>{{ event.entityType }}</small></td><td>#{{ event.entityId }}</td><td>{{ event.actorId === null ? 'System' : '#' + event.actorId }}</td><td>{{ event.beforeStatus ? event.beforeStatus.replaceAll('_', ' ') : '—' }} <span aria-hidden="true">&#8594;</span> {{ event.afterStatus ? event.afterStatus.replaceAll('_', ' ') : '—' }}</td><td class="correlation">{{ event.correlationId || 'Not returned' }}</td></tr> }</tbody></table></div>
          <nav class="pagination" aria-label="Finance history pages"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() - 1)" [disabled]="page() === 0 || loading()">Previous</button><span>Page {{ page() + 1 }} of {{ history()!.totalPages || 1 }}</span><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() + 1)" [disabled]="page() + 1 >= history()!.totalPages || loading()">Next</button></nav>
        </section>
      } @else if (!error()) { <section class="empty aurelis-card"><h2>No decisions found</h2><p>Completed Finance expense decisions will appear here when returned by the backend.</p></section> }
    </section>
  `,
  styles: [`
    .history-page{display:grid;gap:var(--space-5);max-width:80rem;min-width:0}header{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-4)}h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.history-card{min-width:0;padding:var(--space-5);border-radius:var(--radius-xl)}.table-scroll{overflow:auto;border:1px solid var(--glass-border);border-radius:var(--radius-lg)}table{width:100%;min-width:780px;border-collapse:collapse;text-align:left}th,td{padding:.8rem .9rem;border-bottom:1px solid var(--grid-line);color:var(--text-secondary);font-size:var(--text-sm);vertical-align:top}th{color:var(--text-muted);font-size:var(--text-xs);font-weight:700;text-transform:uppercase;letter-spacing:.04em}td strong,td small{display:block}td strong{color:var(--text-primary)}td small{margin-top:.25rem;color:var(--text-muted);font-size:var(--text-xs)}tr:last-child td{border-bottom:0}.correlation{max-width:15rem;overflow-wrap:anywhere}.pagination{display:flex;justify-content:flex-end;align-items:center;gap:var(--space-3);margin-top:var(--space-4);color:var(--text-muted);font-size:var(--text-sm)}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2);padding:var(--space-5);border-radius:var(--radius-lg);color:var(--text-secondary)}.empty{display:grid;justify-items:center;gap:var(--space-2);padding:var(--space-6);border-radius:var(--radius-xl);text-align:center}.empty h2,.empty p{margin:0}.empty h2{color:var(--text-primary)}.empty p{color:var(--text-secondary);font-size:var(--text-sm)}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){header{align-items:stretch;flex-direction:column}.history-card{padding:var(--space-4)}.pagination{justify-content:space-between}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinanceExpenseHistoryComponent implements OnInit {
  private readonly api = inject(FinanceApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly history = signal<PageResponse<AuditEventResponse> | null>(null);
  protected readonly page = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  ngOnInit(): void { this.load(0); }
  protected load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.page.set(page); this.loading.set(true); this.error.set(null);
    this.api.decisionHistory(page, 20).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.history.set(response); this.page.set(response.page); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load Finance decision history.')); this.loading.set(false); },
    });
  }
}
