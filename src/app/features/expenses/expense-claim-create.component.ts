import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { ExpenseClaimResponse } from '../../shared/models/expense.model';
import { TravelRequestSummaryResponse } from '../../shared/models/travel-request.model';
import { readAllPages } from './shared/expense-pages';

@Component({
  selector: 'app-expense-claim-create',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="create-page">
      <a class="back-link" routerLink="/app/expenses">Back to my expenses</a>
      <header><p class="eyebrow">New employee claim</p><h1>Choose an approved trip</h1><p>Only your approved travel requests without an existing expense claim are eligible.</p></header>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="loadTrips()">Try again</button></div> }
      @if (success(); as message) { <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Finding eligible trips...</div> }
      @else if (eligible().length === 0) { <section class="empty aurelis-card"><h2>No eligible trips found</h2><p>A travel request must be approved before an expense claim can be created. Each trip can have one claim.</p></section> }
      @else { <div class="trip-list aurelis-glass">@for (trip of eligible(); track trip.id) { <article class="trip-row"><div><h2>{{ trip.destination }}</h2><p>Request #{{ trip.id }} | {{ trip.startDate | date:'mediumDate' }} - {{ trip.endDate | date:'mediumDate' }}</p></div><div class="trip-row__meta"><strong>{{ trip.estimatedBudget | currency:trip.currency:'code':'1.0-2' }} estimated</strong><button class="aurelis-btn aurelis-btn--primary" type="button" [disabled]="creatingId() !== null" (click)="create(trip)">{{ creatingId() === trip.id ? 'Creating...' : 'Create claim' }}</button></div></article> }</div> }
    </section>
  `,
  styles: [`
    .create-page{display:grid;gap:var(--space-5);max-width:68rem;min-width:0}.back-link{color:var(--text-secondary);font-size:var(--text-sm)}header h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){margin:.45rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.trip-list{padding:0 var(--space-5);border-radius:var(--radius-xl)}.trip-row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);padding:var(--space-4) 0;border-bottom:1px solid var(--grid-line)}.trip-row:last-child{border-bottom:0}.trip-row h2,.trip-row p{margin:0}.trip-row h2{color:var(--text-primary);font-size:var(--text-base)}.trip-row p,.trip-row__meta strong{color:var(--text-secondary);font-size:var(--text-sm)}.trip-row p{margin-top:.35rem}.trip-row__meta{display:flex;align-items:center;gap:var(--space-3);flex-wrap:wrap;justify-content:flex-end}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2);padding:var(--space-5);border-radius:var(--radius-lg);color:var(--text-secondary)}.empty{display:grid;justify-items:center;gap:var(--space-2);padding:var(--space-6);border-radius:var(--radius-xl);text-align:center}.empty h2,.empty p{margin:0}.empty h2{color:var(--text-primary)}.empty p{max-width:35rem;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){.trip-list{padding:0 var(--space-4)}.trip-row{align-items:stretch;flex-direction:column}.trip-row__meta{align-items:stretch;flex-direction:column}.trip-row__meta button{width:100%;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseClaimCreateComponent implements OnInit {
  private readonly expenses = inject(ExpenseApiService);
  private readonly travel = inject(TravelRequestApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly eligible = signal<TravelRequestSummaryResponse[]>([]);
  protected readonly loading = signal(false);
  protected readonly creatingId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  ngOnInit(): void { this.loadTrips(); }

  protected loadTrips(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      trips: readAllPages((page) => this.travel.listMine(page, 100)),
      claims: readAllPages((page) => this.expenses.listMyClaims(page, 100)),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ trips, claims }) => {
        const claimedTripIds = new Set(claims.map((claim) => claim.travelRequestId));
        this.eligible.set(trips.filter((trip) => trip.status === 'APPROVED' && !claimedTripIds.has(trip.id)));
        this.loading.set(false);
      },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to find eligible trips.')); this.loading.set(false); },
    });
  }

  protected create(trip: TravelRequestSummaryResponse): void {
    if (this.creatingId() !== null || trip.status !== 'APPROVED') return;
    this.creatingId.set(trip.id);
    this.success.set(null);
    this.error.set(null);
    this.expenses.createClaim({ travelRequestId: trip.id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim: ExpenseClaimResponse) => {
        this.creatingId.set(null);
        void this.router.navigate(['/app/expenses', claim.id]);
      },
      error: (error: unknown) => {
        this.creatingId.set(null);
        this.error.set(apiErrorMessage(error, 'Unable to create an expense claim for this trip. The backend may have changed its eligibility.'));
      },
    });
  }
}
