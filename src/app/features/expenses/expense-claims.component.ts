import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { ExpenseClaimResponse } from '../../shared/models/expense.model';
import { ExpenseStatusBadgeComponent } from './shared/expense-ui.components';

@Component({
  selector: 'app-expense-claims',
  standalone: true,
  imports: [CurrencyPipe, FormsModule, RouterLink, ExpenseStatusBadgeComponent],
  template: `
    <section class="expense-page">
      <header class="expense-page__header">
        <div><p class="eyebrow">Employee workspace</p><h1>My expenses</h1><p>Prepare a claim for an approved trip and follow it through Finance review.</p></div>
        <a class="aurelis-btn aurelis-btn--primary" routerLink="/app/expenses/new">Start a claim</a>
      </header>
      <div class="expense-filters aurelis-glass-subtle">
        <label><span>Search claims</span><input class="aurelis-input" type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Claim or trip ID" /></label>
        <label><span>Status</span><select class="aurelis-input" [ngModel]="status()" (ngModelChange)="status.set($event)"><option value="all">All statuses</option>@for (value of statuses(); track value) { <option [value]="value">{{ value.replaceAll('_', ' ') }}</option> }</select></label>
        <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page())" [disabled]="loading()">Refresh</button>
      </div>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button type="button" class="text-button" (click)="load(page())">Try again</button></div> }
      @if (loading()) { <div class="expense-loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading your expense claims...</div> }
      @else if (claims().length === 0) {
        <section class="expense-empty aurelis-card"><span aria-hidden="true">E</span><h2>No expense claims yet</h2><p>Claims become available after a travel request is approved. You can add expenses, review policy findings, and submit a finished claim from here.</p><a class="aurelis-btn aurelis-btn--primary" routerLink="/app/expenses/new">Find an approved trip</a></section>
      } @else if (filtered().length === 0) { <p class="expense-empty-note">No claims on this page match your filters.</p> }
      @else {
        <div class="claims-list aurelis-glass">
          @for (claim of filtered(); track claim.id) {
            <a class="claim-row" [routerLink]="['/app/expenses', claim.id]">
              <span class="claim-row__title"><strong>Claim #{{ claim.id }}</strong><small>Travel request #{{ claim.travelRequestId }}</small></span>
              <span class="claim-row__amount">{{ claim.totalAmount | currency:claim.currency:'code':'1.2-2' }}</span>
              <app-expense-status-badge [status]="claim.status" />
              <span class="claim-row__arrow" aria-hidden="true">&#8594;</span>
            </a>
          }
        </div>
        <nav class="pagination" aria-label="Expense claims pages">
          <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() - 1)" [disabled]="page() === 0 || loading()">Previous</button>
          <span>Page {{ page() + 1 }} of {{ totalPages() }}</span>
          <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="load(page() + 1)" [disabled]="page() + 1 >= totalPages() || loading()">Next</button>
        </nav>
      }
    </section>
  `,
  styles: [`
    .expense-page{display:grid;gap:var(--space-5);max-width:76rem;min-width:0}.expense-page__header{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-4)}.expense-page__header h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}.expense-page__header p:not(.eyebrow){max-width:42rem;margin:.45rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.expense-filters{display:flex;align-items:flex-end;gap:var(--space-3);flex-wrap:wrap;padding:var(--space-4);border-radius:var(--radius-lg)}.expense-filters label{display:grid;flex:1;min-width:12rem;gap:.4rem;color:var(--text-secondary);font-size:var(--text-xs);font-weight:650}.expense-filters .aurelis-input{width:100%;border:1px solid var(--input-border);border-radius:var(--radius-md);background:var(--input-bg);color:var(--text-primary)}.claims-list{padding:0 var(--space-4);border-radius:var(--radius-xl)}.claim-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;align-items:center;gap:var(--space-4);padding:var(--space-4) 0;border-bottom:1px solid var(--grid-line);color:inherit;text-decoration:none}.claim-row:last-child{border-bottom:0}.claim-row:hover{background:var(--glass-bg-subtle)}.claim-row__title{display:grid;gap:.3rem;min-width:0}.claim-row__title strong,.claim-row__amount{color:var(--text-primary);font-size:var(--text-sm)}.claim-row__title small,.pagination span,.expense-empty-note{color:var(--text-secondary);font-size:var(--text-xs)}.claim-row__arrow{color:var(--brand-primary)}.pagination{display:flex;align-items:center;justify-content:center;gap:var(--space-4)}.expense-loading,.expense-empty{display:grid;justify-items:center;gap:var(--space-3);padding:clamp(2rem,6vw,4rem);border-radius:var(--radius-xl);text-align:center}.expense-loading{display:flex;justify-content:center;color:var(--text-secondary)}.expense-empty>span{display:grid;place-items:center;width:2.5rem;height:2.5rem;border:1px solid var(--glass-border);border-radius:50%;color:var(--brand-primary)}.expense-empty h2,.expense-empty p{margin:0}.expense-empty h2{color:var(--text-primary);font-size:var(--text-lg)}.expense-empty p{max-width:35rem;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){.expense-page__header{align-items:stretch;flex-direction:column}.expense-page__header .aurelis-btn{width:100%;justify-content:center}.claim-row{grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2)}.claim-row__amount{grid-column:1}.claim-row app-expense-status-badge{grid-column:2;grid-row:1}.claim-row__arrow{display:none}.pagination{gap:var(--space-2);flex-wrap:wrap}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseClaimsComponent implements OnInit {
  private readonly api = inject(ExpenseApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly claims = signal<ExpenseClaimResponse[]>([]);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly query = signal('');
  protected readonly status = signal('all');
  protected readonly statuses = computed(() => [...new Set(this.claims().map((claim) => claim.status))].sort());
  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.claims().filter((claim) => (!query || String(claim.id).includes(query) || String(claim.travelRequestId).includes(query)) && (this.status() === 'all' || claim.status === this.status()));
  });

  ngOnInit(): void { this.load(0); }

  protected load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.api.listMyClaims(page, 20).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { this.claims.set(response.items); this.page.set(response.page); this.totalPages.set(Math.max(response.totalPages, 1)); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load your expense claims.')); this.loading.set(false); },
    });
  }
}
