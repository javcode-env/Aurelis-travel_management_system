import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FinanceApiService } from '../../../core/services/finance-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { ExpenseClaimReviewResponse, ExpenseClaimResponse, ExpenseDecisionRequest, ExpenseEntryResponse, ReceiptResponse, ReimbursementCreateRequest } from '../../../shared/models/expense.model';
import { ReimbursementResponse } from '../../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../../shared/models/travel-request.model';
import { ExpenseDecisionFormComponent } from './expense-decision-form.component';
import { ExpenseReceiptControlComponent } from '../shared/expense-receipt-control.component';
import { ExpenseClaimSummaryComponent, ExpensePolicyPanelComponent, ExpenseStatusBadgeComponent } from '../shared/expense-ui.components';
import { FinanceReimbursementFormComponent } from './finance-reimbursement-form.component';

@Component({
  selector: 'app-finance-expense-review',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ExpenseDecisionFormComponent, FinanceReimbursementFormComponent, ExpenseReceiptControlComponent, ExpenseClaimSummaryComponent, ExpensePolicyPanelComponent, ExpenseStatusBadgeComponent],
  template: `
    <section class="review-page">
      <a class="back-link" routerLink="/app/expense-review">Back to Finance queue</a>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="load()">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading submitted claim...</div> }
      @else if (review(); as detail) {
        <header class="review-heading"><div><p class="eyebrow">Finance claim review</p><h1>Claim #{{ detail.claim.id }}</h1><p>Travel request #{{ detail.claim.travelRequestId }}</p></div><app-expense-status-badge [status]="detail.claim.status" /></header>
        @if (success(); as message) { <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div> }
        @if (decisionError(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div> }
        <app-expense-claim-summary [claim]="detail.claim" [travel]="detail.travelRequest" />
        @if (detail.claim.decisionAt || detail.claim.decisionReason) { <section class="decision-history aurelis-glass-subtle" aria-label="Previous Finance decision"><small>Previous Finance decision</small><strong>Actor #{{ detail.claim.decisionActorId ?? 'Not returned' }} · {{ detail.claim.decisionAt ? (detail.claim.decisionAt | date:'medium') : 'Date not returned' }}</strong></section> }
        <section class="employee-context aurelis-glass-subtle" aria-label="Employee and travel context"><div><small>Employee ID</small><strong>#{{ detail.travelRequest.employeeId }}</strong></div><div><small>Department snapshot</small><strong>{{ detail.travelRequest.departmentCodeSnapshot }} · {{ detail.travelRequest.departmentNameSnapshot }}</strong></div><div><small>Estimated trip budget</small><strong>{{ detail.travelRequest.estimatedBudget | currency:detail.travelRequest.currency:'code':'1.2-2' }}</strong></div><div><small>Travel class</small><strong>{{ detail.travelRequest.travelClass.replaceAll('_', ' ') }}</strong></div><div class="employee-context__purpose"><small>Business purpose</small><strong>{{ detail.travelRequest.purpose }}</strong></div></section>
        <section class="entries-section" aria-labelledby="review-entries-heading"><div class="section-heading"><div><p class="eyebrow">Submitted claim</p><h2 id="review-entries-heading">Expense entries</h2></div><span>{{ detail.entries.length }} entries</span></div>
          @if (!detail.entries.length) { <p class="empty-note aurelis-glass-subtle">The backend returned no expense entries for this submitted claim.</p> }
          @for (entry of detail.entries; track entry.id) { <article class="entry-card aurelis-card"><div class="entry-card__top"><div><span class="category">{{ entry.category }}</span><h3>{{ entry.amount | currency:entry.currency:'code':'1.2-2' }}</h3><p>{{ entry.expenseDate | date:'mediumDate' }}@if (entry.description) { | {{ entry.description }} }@if (entry.nights) { | {{ entry.nights }} night(s) }</p></div></div><app-expense-receipt-control [entryId]="entry.id" [receipt]="receiptFor(entry.id)" [editable]="false" [metadataReady]="true" [unavailableText]="'No receipt metadata was returned for this entry.'" /></article> }
        </section>
        <app-expense-policy-panel [evaluation]="detail.expensePolicyEvaluation" />
        @if (payment(); as reimbursement) { <section class="reimbursement-note aurelis-card"><p class="eyebrow">Recorded reimbursement</p><h2>{{ reimbursement.amount | currency:'INR':'code':'1.2-2' }}</h2><p>Reference {{ reimbursement.reference }} · {{ reimbursement.reimbursementDate | date:'mediumDate' }}</p></section> }
        @if (detail.claim.status === 'APPROVED' && reimbursementLoading()) { <p class="loading aurelis-glass" role="status">Checking reimbursement record...</p> }
        @if (detail.claim.status === 'APPROVED' && !payment() && !reimbursementLoading() && !decisionError()) { <app-finance-reimbursement-form [claim]="detail.claim" [busy]="reimbursing()" (submitted)="recordReimbursement($event)" /> }
        @if (detail.claim.status === 'PENDING_FINANCE_REVIEW') { <app-expense-decision-form [evaluation]="detail.expensePolicyEvaluation" [busy]="deciding()" (decision)="decide($event)" /> }
        @else { <div class="aurelis-alert aurelis-alert--info" role="status">This claim is no longer awaiting a Finance decision. The backend returned the current state; decision controls are hidden.</div> }
      }
    </section>
  `,
  styles: [`
    .review-page{display:grid;gap:var(--space-5);max-width:78rem;min-width:0}.back-link{color:var(--text-secondary);font-size:var(--text-sm)}.review-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4)}.review-heading h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}.review-heading p:not(.eyebrow){margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm)}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.employee-context{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:var(--space-3);padding:var(--space-4);border-radius:var(--radius-lg)}.employee-context>div{display:grid;gap:.25rem;min-width:0}.employee-context small{color:var(--text-muted);font-size:var(--text-xs)}.employee-context strong{color:var(--text-primary);font-size:var(--text-sm);overflow-wrap:anywhere}.employee-context__purpose{grid-column:1/-1}.entries-section{display:grid;gap:var(--space-3);min-width:0}.section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-3)}.section-heading h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.section-heading>span{color:var(--text-secondary);font-size:var(--text-sm)}.entry-card{display:grid;gap:var(--space-3);min-width:0;padding:var(--space-4);border-radius:var(--radius-lg)}.entry-card__top{display:flex;justify-content:space-between;gap:var(--space-3)}.entry-card h3,.entry-card p{margin:.3rem 0 0}.entry-card h3{color:var(--text-primary);font-size:var(--text-lg)}.entry-card p{color:var(--text-secondary);font-size:var(--text-sm);overflow-wrap:anywhere}.category{color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.06em}.empty-note,.loading{margin:0;padding:var(--space-4);border-radius:var(--radius-lg);color:var(--text-secondary);font-size:var(--text-sm)}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2)}.reimbursement-note{padding:var(--space-4);border-radius:var(--radius-lg)}.reimbursement-note h2{margin:0;color:var(--text-primary)}.reimbursement-note p:not(.eyebrow){margin:.35rem 0 0;color:var(--text-secondary);font-size:var(--text-sm)}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){.review-heading{align-items:stretch;flex-direction:column}.employee-context{padding:var(--space-3)}}
  `, `.decision-history{display:grid;gap:.3rem;padding:var(--space-3);border-radius:var(--radius-md)}.decision-history small{color:var(--text-muted);font-size:var(--text-xs)}.decision-history strong{color:var(--text-primary);font-size:var(--text-sm);overflow-wrap:anywhere}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinanceExpenseReviewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(FinanceApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly claimId = signal(0);
  protected readonly review = signal<ExpenseClaimReviewResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly deciding = signal(false);
  protected readonly reimbursing = signal(false);
  protected readonly reimbursementLoading = signal(false);
  protected readonly payment = signal<ReimbursementResponse | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly decisionError = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.loading.set(false); this.error.set('The expense claim ID is invalid.'); return; }
    this.claimId.set(id); this.load();
  }

  protected load(): void {
    if (!this.claimId()) return;
    this.loading.set(true); this.error.set(null);
    this.api.claimDetails(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (detail) => {
        this.review.set(detail); this.payment.set(detail.reimbursement); this.loading.set(false);
        if (!detail.reimbursement && (detail.claim.status === 'APPROVED' || detail.claim.status === 'REIMBURSED')) this.loadReimbursement();
      },
      error: (error: unknown) => {
        this.error.set(this.claimLoadError(error)); this.loading.set(false);
      },
    });
  }

  protected receiptFor(entryId: number): ReceiptResponse | null {
    return this.review()?.receipts.find((receipt) => receipt.expenseEntryId === entryId) ?? null;
  }

  private claimLoadError(error: unknown): string {
    const fallback = error instanceof HttpErrorResponse && error.status === 404
      ? 'Finance cannot access draft claims. Only submitted claims are available for review.'
      : 'Unable to load this expense claim for Finance review.';
    if (error instanceof HttpErrorResponse && error.status === 404) {
      const body: unknown = error.error;
      const hasApiMessage = typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string' && body.message.length > 0;
      if (!hasApiMessage) return fallback;
    }
    return apiErrorMessage(error, fallback);
  }

  protected decide(request: ExpenseDecisionRequest): void {
    if (this.review()?.claim.status !== 'PENDING_FINANCE_REVIEW' || this.deciding()) return;
    this.deciding.set(true); this.decisionError.set(null); this.success.set(null);
    this.api.decide(this.claimId(), request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim: ExpenseClaimResponse) => {
        this.deciding.set(false);
        this.success.set(request.decision === 'APPROVE' ? 'Expense claim approved.' : 'Expense claim rejected. The employee can review the reason and reopen it.');
        const current = this.review();
        if (current) this.review.set({ ...current, claim });
        this.load();
      },
      error: (error: unknown) => { this.deciding.set(false); this.decisionError.set(apiErrorMessage(error, 'Unable to record the Finance decision. The claim state may have changed; refresh before trying again.')); },
    });
  }

  protected recordReimbursement(request: ReimbursementCreateRequest): void {
    if (this.review()?.claim.status !== 'APPROVED' || this.payment() || this.reimbursing()) return;
    this.reimbursing.set(true); this.decisionError.set(null); this.success.set(null);
    this.api.createReimbursement(this.claimId(), request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (payment) => { this.payment.set(payment); this.reimbursing.set(false); this.success.set('Full reimbursement recorded.'); this.load(); },
      error: (error: unknown) => { this.reimbursing.set(false); this.decisionError.set(apiErrorMessage(error, 'Unable to record reimbursement. Refresh the claim before trying again.')); },
    });
  }

  private loadReimbursement(): void {
    this.reimbursementLoading.set(true);
    this.api.getReimbursement(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (payment) => { this.payment.set(payment); this.reimbursementLoading.set(false); },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) { this.payment.set(null); this.reimbursementLoading.set(false); return; }
        this.reimbursementLoading.set(false);
        this.decisionError.set(apiErrorMessage(error, 'Unable to load the reimbursement record.'));
      },
    });
  }
}
