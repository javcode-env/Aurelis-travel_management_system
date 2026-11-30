import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { FinanceApiService } from '../../core/services/finance-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { PageResponse } from '../../shared/models/api.model';
import { ReimbursementResponse } from '../../shared/models/dashboard.model';

@Component({
  selector: 'app-reimbursements',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="reimbursements-page">
      <header><div><p class="eyebrow">{{ financeMode ? 'Finance workspace' : 'Employee workspace' }}</p><h1>{{ financeMode ? 'Reimbursement records' : 'My reimbursements' }}</h1><p>{{ financeMode ? 'Full reimbursement records returned by Finance.' : 'Reimbursements linked to your expense claims.' }}</p></div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page())" [disabled]="loading()">Refresh</button></header>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="load(page())">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading reimbursement history...</div> }
      @else if (records()?.items?.length) { <section class="records aurelis-card"><div class="table-scroll" role="region" aria-label="Reimbursement history" tabindex="0"><table><thead><tr><th>Record</th><th>Claim</th><th>Amount</th><th>Payment reference</th><th>Reimbursement date</th><th>Created</th><th><span class="sr-only">Open claim</span></th></tr></thead><tbody>@for (payment of records()!.items; track payment.id) { <tr><td>#{{ payment.id }}</td><td>#{{ payment.claimId }}</td><td>{{ payment.amount | currency:'INR':'code':'1.2-2' }}</td><td class="reference">{{ payment.reference }}</td><td>{{ payment.reimbursementDate | date:'mediumDate' }}</td><td>{{ payment.createdAt | date:'medium' }}</td><td><a class="aurelis-btn aurelis-btn--ghost" [routerLink]="claimRoute(payment.claimId)">View claim</a></td></tr> }</tbody></table></div>
        <nav class="pagination" aria-label="Reimbursement history pages"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() - 1)" [disabled]="page() === 0 || loading()">Previous</button><span>Page {{ page() + 1 }} of {{ records()!.totalPages || 1 }}</span><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() + 1)" [disabled]="page() + 1 >= records()!.totalPages || loading()">Next</button></nav>
      </section> }
      @else if (!error()) { <section class="empty aurelis-card"><span aria-hidden="true">R</span><h2>No reimbursement records yet</h2><p>{{ financeMode ? 'Records appear after a full reimbursement is recorded.' : 'Your reimbursement records appear here after Finance records payment.' }}</p></section> }
    </section>
  `,
  styles: [`
    .reimbursements-page{display:grid;gap:var(--space-5);max-width:80rem;min-width:0}header{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-4)}h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.records{min-width:0;padding:var(--space-5);border-radius:var(--radius-xl)}.table-scroll{overflow:auto;border:1px solid var(--glass-border);border-radius:var(--radius-lg)}table{width:100%;min-width:820px;border-collapse:collapse;text-align:left}th,td{padding:.8rem .9rem;border-bottom:1px solid var(--grid-line);color:var(--text-secondary);font-size:var(--text-sm);vertical-align:top}th{color:var(--text-muted);font-size:var(--text-xs);font-weight:700;text-transform:uppercase;letter-spacing:.04em}tr:last-child td{border-bottom:0}.reference{max-width:18rem;overflow-wrap:anywhere}.pagination{display:flex;align-items:center;justify-content:flex-end;gap:var(--space-3);margin-top:var(--space-4);color:var(--text-muted);font-size:var(--text-sm)}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2);padding:var(--space-5);border-radius:var(--radius-lg);color:var(--text-secondary)}.empty{display:grid;justify-items:center;gap:var(--space-2);padding:var(--space-6);border-radius:var(--radius-xl);text-align:center}.empty>span{display:grid;place-items:center;width:2.5rem;height:2.5rem;border:1px solid var(--glass-border);border-radius:50%;color:var(--brand-primary)}.empty h2,.empty p{margin:0}.empty h2{color:var(--text-primary)}.empty p{color:var(--text-secondary);font-size:var(--text-sm)}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){header{align-items:stretch;flex-direction:column}.records{padding:var(--space-4)}.pagination{justify-content:space-between}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReimbursementsComponent implements OnInit {
  private readonly employeeApi = inject(ExpenseApiService);
  private readonly financeApi = inject(FinanceApiService);
  private readonly auth = inject(AuthFacadeService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly financeMode = this.auth.roleHints().includes('FINANCE');
  protected readonly records = signal<PageResponse<ReimbursementResponse> | null>(null);
  protected readonly page = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  ngOnInit(): void { this.load(0); }
  protected load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.page.set(page); this.loading.set(true); this.error.set(null);
    const request = this.financeMode ? this.financeApi.reimbursements(page, 20) : this.employeeApi.listMyReimbursements(page, 20);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.records.set(response); this.page.set(response.page); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load reimbursement history.')); this.loading.set(false); },
    });
  }
  protected claimRoute(claimId: number): readonly string[] { return this.financeMode ? ['/app/expense-review', String(claimId)] : ['/app/expenses', String(claimId)]; }
}
