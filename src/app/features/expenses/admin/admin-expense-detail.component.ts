import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ExpenseApiService } from '../../../core/services/expense-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { ExpenseClaimReviewResponse, ReceiptResponse } from '../../../shared/models/expense.model';
import { ExpenseReceiptControlComponent } from '../shared/expense-receipt-control.component';
import { ExpenseClaimSummaryComponent, ExpensePolicyPanelComponent, ExpenseStatusBadgeComponent } from '../shared/expense-ui.components';

@Component({
  selector: 'app-admin-expense-detail',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ExpenseReceiptControlComponent, ExpenseClaimSummaryComponent, ExpensePolicyPanelComponent, ExpenseStatusBadgeComponent],
  template: `
    <section class="admin-detail-page">
      <a class="back-link" routerLink="/app/admin-expenses">Back to claim lookup</a>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button class="text-button" type="button" (click)="load()">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading permitted claim details...</div> }
      @else if (review(); as detail) {
        <header><div><p class="eyebrow">Admin read-only oversight</p><h1>Expense claim #{{ detail.claim.id }}</h1><p>No edits, decisions, or reimbursement actions are available in Admin oversight.</p></div><app-expense-status-badge [status]="detail.claim.status" /></header>
        <app-expense-claim-summary [claim]="detail.claim" [travel]="detail.travelRequest" />
        <section class="context aurelis-glass-subtle" aria-label="Claim context"><div><small>Employee ID</small><strong>#{{ detail.travelRequest.employeeId }}</strong></div><div><small>Department snapshot</small><strong>{{ detail.travelRequest.departmentCodeSnapshot }} · {{ detail.travelRequest.departmentNameSnapshot }}</strong></div><div><small>Destination</small><strong>{{ detail.travelRequest.destination }}</strong></div><div><small>Trip period</small><strong>{{ detail.travelRequest.startDate | date:'mediumDate' }} – {{ detail.travelRequest.endDate | date:'mediumDate' }}</strong></div><div class="purpose"><small>Purpose</small><strong>{{ detail.travelRequest.purpose }}</strong></div></section>
        <section class="entries" aria-labelledby="admin-entries-heading"><div><p class="eyebrow">Read-only record</p><h2 id="admin-entries-heading">Expense entries</h2></div>@if (!detail.entries.length) { <p class="empty aurelis-glass-subtle">No entries were returned for this claim.</p> }@for (entry of detail.entries; track entry.id) { <article class="entry aurelis-card"><div><span>{{ entry.category }}</span><h3>{{ entry.amount | currency:entry.currency:'code':'1.2-2' }}</h3><p>{{ entry.expenseDate | date:'mediumDate' }}@if (entry.description) { | {{ entry.description }} }@if (entry.nights) { | {{ entry.nights }} night(s) }</p></div><app-expense-receipt-control [entryId]="entry.id" [receipt]="receiptFor(entry.id)" [editable]="false" [metadataReady]="true" [unavailableText]="'No receipt metadata was returned for this entry.'" /></article> }</section>
        <app-expense-policy-panel [evaluation]="detail.expensePolicyEvaluation" />
        @if (detail.travelPolicyEvaluation) { <section class="policy-context aurelis-glass-subtle"><strong>Travel policy evaluation</strong><p>{{ detail.travelPolicyEvaluation.policyName }} · Revision {{ detail.travelPolicyEvaluation.policyRevision }}</p>@if (detail.travelPolicyEvaluation.violations.length) { <ul>@for (finding of detail.travelPolicyEvaluation.violations; track finding.id) { <li>{{ finding.ruleCode }}: {{ finding.explanation }}</li> }</ul> } @else { <p>No travel-policy violations were returned.</p> }</section> }
        @if (detail.reimbursement; as reimbursement) { <section class="payment aurelis-card"><p class="eyebrow">Reimbursement record</p><h2>{{ reimbursement.amount | currency:'INR':'code':'1.2-2' }}</h2><p>Reference {{ reimbursement.reference }} · {{ reimbursement.reimbursementDate | date:'mediumDate' }} · Record #{{ reimbursement.id }}</p></section> }
        @if (detail.claim.decisionAt || detail.claim.decisionReason) { <section class="decision-context aurelis-glass-subtle"><h2>Decision record</h2><p>Actor #{{ detail.claim.decisionActorId ?? 'Not returned' }} · {{ detail.claim.decisionAt ? (detail.claim.decisionAt | date:'medium') : 'Date not returned' }}</p>@if (detail.claim.decisionReason) { <blockquote>{{ detail.claim.decisionReason }}</blockquote> }</section> }
      }
    </section>
  `,
  styles: [`
    .admin-detail-page{display:grid;gap:var(--space-5);max-width:78rem;min-width:0}.back-link{color:var(--text-secondary);font-size:var(--text-sm)}header{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4)}h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm)}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.context{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:var(--space-3);padding:var(--space-4);border-radius:var(--radius-lg)}.context>div{display:grid;gap:.25rem;min-width:0}.context small{color:var(--text-muted);font-size:var(--text-xs)}.context strong{color:var(--text-primary);font-size:var(--text-sm);overflow-wrap:anywhere}.purpose{grid-column:1/-1}.entries{display:grid;gap:var(--space-3);min-width:0}.entries h2,.decision-context h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.entry{display:grid;gap:var(--space-3);padding:var(--space-4);border-radius:var(--radius-lg)}.entry span{color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.06em}.entry h3{margin:.3rem 0 0;color:var(--text-primary);font-size:var(--text-lg)}.entry p,.payment p:not(.eyebrow),.decision-context p{margin:.3rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5;overflow-wrap:anywhere}.payment,.decision-context,.policy-context{padding:var(--space-4);border-radius:var(--radius-lg)}.payment h2{margin:0;color:var(--text-primary)}.decision-context blockquote{margin:var(--space-3) 0 0;padding:var(--space-3);border-left:3px solid var(--glass-border-strong);color:var(--text-secondary);white-space:pre-wrap}.policy-context strong{color:var(--text-primary)}.policy-context p,.policy-context li{color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.policy-context p{margin:.4rem 0}.policy-context ul{padding-left:1.25rem}.empty,.loading{padding:var(--space-4);border-radius:var(--radius-lg);color:var(--text-secondary);font-size:var(--text-sm)}.loading{display:flex;justify-content:center;align-items:center;gap:var(--space-2)}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){header{align-items:stretch;flex-direction:column}.context{padding:var(--space-3)}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminExpenseDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ExpenseApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly claimId = signal(0);
  protected readonly review = signal<ExpenseClaimReviewResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.loading.set(false); this.error.set('The expense claim ID is invalid.'); return; }
    this.claimId.set(id); this.load();
  }
  protected load(): void {
    if (!this.claimId()) return;
    this.loading.set(true); this.error.set(null);
    this.api.getAdminClaimReview(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (review) => { this.review.set(review); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'The backend did not authorize this claim for Admin oversight.')); this.loading.set(false); },
    });
  }
  protected receiptFor(entryId: number): ReceiptResponse | null { return this.review()?.receipts.find((receipt) => receipt.expenseEntryId === entryId) ?? null; }
}
