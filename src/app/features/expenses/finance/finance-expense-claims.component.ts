import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { FinanceApiService } from '../../../core/services/finance-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { PageResponse } from '../../../shared/models/api.model';
import { ExpenseClaimResponse } from '../../../shared/models/expense.model';
import { ExpenseStatusBadgeComponent } from '../shared/expense-ui.components';

@Component({
  selector: 'app-finance-expense-claims',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ExpenseStatusBadgeComponent],
  template: `
    <section class="finance-page">
      <header class="page-header"><div><p class="eyebrow">Finance workspace</p><h1>Expense review queue</h1><p>Submitted claims awaiting Finance review. Draft claims are not available in this queue.</p></div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page())" [disabled]="loading()">Refresh</button></header>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="load(page())">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading Finance queue...</div> }
      @else if (queue()?.items?.length) {
        <section class="queue-card aurelis-card"><div class="queue-heading"><div><h2>Claims awaiting a decision</h2><p>{{ queue()?.totalElements }} submitted claim(s)</p></div><span class="queue-label">Finance only</span></div>
          <div class="table-scroll" role="region" aria-label="Expense review queue" tabindex="0"><table><thead><tr><th>Claim</th><th>Travel request</th><th>Claim total</th><th>Submitted</th><th>Status</th><th><span class="sr-only">Review claim</span></th></tr></thead><tbody>@for (claim of queue()!.items; track claim.id) { <tr><td>#{{ claim.id }}</td><td>#{{ claim.travelRequestId }}</td><td>{{ claim.totalAmount | currency:claim.currency:'code':'1.2-2' }}</td><td>{{ claim.submittedAt ? (claim.submittedAt | date:'medium') : '—' }}</td><td><app-expense-status-badge [status]="claim.status" /></td><td><a class="aurelis-btn aurelis-btn--ghost" [routerLink]="['/app/expense-review', claim.id]">Review claim</a></td></tr> }</tbody></table></div>
          <nav class="pagination" aria-label="Finance queue pages"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() - 1)" [disabled]="page() === 0 || loading()">Previous</button><span>Page {{ page() + 1 }} of {{ queue()!.totalPages || 1 }}</span><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() + 1)" [disabled]="page() + 1 >= queue()!.totalPages || loading()">Next</button></nav>
        </section>
      } @else if (!error()) { <section class="empty aurelis-card"><span aria-hidden="true">F</span><h2>Review queue is clear</h2><p>Submitted expense claims awaiting Finance will appear here.</p></section> }
    </section>
  `,
  styles: [`
    .finance-page{display:grid;gap:var(--space-5);max-width:80rem;min-width:0}.page-header,.queue-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-4)}h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.page-header p:not(.eyebrow),.queue-heading p{margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.queue-card{min-width:0;padding:var(--space-5);border-radius:var(--radius-xl)}.queue-label{padding:.35rem .65rem;border:1px solid var(--glass-border-strong);border-radius:999px;color:var(--text-secondary);font-size:var(--text-xs)}.table-scroll{width:100%;overflow:auto;margin-top:var(--space-4);border:1px solid var(--glass-border);border-radius:var(--radius-lg)}table{width:100%;min-width:850px;border-collapse:collapse;text-align:left}th,td{padding:.8rem .9rem;border-bottom:1px solid var(--grid-line);color:var(--text-secondary);font-size:var(--text-sm);vertical-align:top}th{color:var(--text-muted);font-size:var(--text-xs);font-weight:700;text-transform:uppercase;letter-spacing:.04em}td small{display:block;margin-top:.25rem;color:var(--text-muted);font-size:var(--text-xs)}tr:last-child td{border-bottom:0}.pagination{display:flex;align-items:center;justify-content:flex-end;gap:var(--space-3);margin-top:var(--space-4);color:var(--text-muted);font-size:var(--text-sm)}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2);padding:var(--space-5);border-radius:var(--radius-lg);color:var(--text-secondary)}.empty{display:grid;justify-items:center;gap:var(--space-2);padding:var(--space-6);border-radius:var(--radius-xl);text-align:center}.empty>span{display:grid;place-items:center;width:2.5rem;height:2.5rem;border:1px solid var(--glass-border);border-radius:50%;color:var(--brand-primary)}.empty h2,.empty p{margin:0}.empty p{color:var(--text-secondary);font-size:var(--text-sm)}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:640px){.page-header,.queue-heading{align-items:stretch;flex-direction:column}.queue-card{padding:var(--space-4)}.pagination{justify-content:space-between}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinanceExpenseClaimsComponent implements OnInit {
  private readonly api = inject(FinanceApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly queue = signal<PageResponse<ExpenseClaimResponse> | null>(null);
  protected readonly page = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  ngOnInit(): void { this.load(0); }
  protected load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.page.set(page); this.loading.set(true); this.error.set(null);
    this.api.reviewQueue(page, 20).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.queue.set(response); this.page.set(response.page); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load Finance expense claims.')); this.loading.set(false); },
    });
  }
}
