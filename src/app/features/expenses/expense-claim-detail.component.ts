import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, of, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { ReimbursementResponse } from '../../shared/models/dashboard.model';
import {
  ApplicableExpensePolicyResponse,
  ExpenseClaimResponse,
  ExpenseEntryRequest,
  ExpenseEntryResponse,
  ExpensePolicyEvaluationResponse,
  ReceiptResponse,
} from '../../shared/models/expense.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { readAllPages } from './shared/expense-pages';
import { ExpenseEntryFormComponent } from './shared/expense-entry-form.component';
import { ExpenseReceiptControlComponent } from './shared/expense-receipt-control.component';
import {
  ExpenseClaimSummaryComponent,
  ExpensePolicyPanelComponent,
  ExpenseStatusBadgeComponent,
} from './shared/expense-ui.components';

@Component({
  selector: 'app-expense-claim-detail',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ExpenseEntryFormComponent, ExpenseReceiptControlComponent, ExpenseClaimSummaryComponent, ExpensePolicyPanelComponent, ExpenseStatusBadgeComponent],
  template: `
    <section class="detail-page">
      <a class="back-link" routerLink="/app/expenses">Back to my expenses</a>
      @if (error(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }} <button type="button" class="text-button" (click)="load()">Try again</button></div> }
      @if (loading()) { <div class="loading aurelis-glass" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Loading claim details...</div> }
      @else if (claim(); as current) {
        <header class="detail-heading"><div><p class="eyebrow">Expense management</p><h1>{{ travel()?.destination || 'Expense claim' }}</h1><p>Claim #{{ current.id }} | Travel request #{{ current.travelRequestId }}</p></div><app-expense-status-badge [status]="current.status" /></header>
        @if (success(); as message) { <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div> }
        @if (actionError(); as message) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div> }
        <app-expense-claim-summary [claim]="current" [travel]="travel()" />
        @if (reimbursement(); as payment) { <section class="confirm-panel aurelis-glass-subtle" aria-label="Reimbursement details"><p class="eyebrow">Reimbursement recorded</p><h2>{{ payment.amount | currency:'INR':'code':'1.2-2' }}</h2><p>Reference {{ payment.reference }} | {{ payment.reimbursementDate | date:'mediumDate' }}</p></section> }
        @if (current.status === 'DRAFT' || current.status === 'REJECTED') {
          <section class="actions-panel aurelis-glass-subtle" aria-label="Claim actions">
            @if (current.status === 'DRAFT') {
              <div><strong>Draft claim</strong><p>Review entries and policy findings before you submit. Submission is a separate action and will not happen automatically.</p></div>
              @if (evaluation()?.outcome === 'BLOCK') { <div class="aurelis-alert aurelis-alert--error" role="alert">The backend policy evaluation returned BLOCK. Submission is disabled until the blocking findings are addressed.</div> }
              <div class="action-buttons"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="previewPolicy()" [disabled]="busy() || entries().length === 0">{{ previewing() ? 'Evaluating...' : 'Preview policy' }}</button><button class="aurelis-btn aurelis-btn--primary" type="button" (click)="confirmSubmit.set(true)" [disabled]="busy() || entries().length === 0 || evaluation()?.outcome === 'BLOCK'">Submit claim</button></div>
            } @else {
              <div><strong>Finance requested changes</strong><p>The previous decision reason is shown above. Reopening returns this claim to draft so you can revise and resubmit it.</p></div>
              @if (!confirmReopen()) { <button class="aurelis-btn aurelis-btn--primary" type="button" (click)="confirmReopen.set(true)" [disabled]="busy()">Reopen as draft</button> }
            }
          </section>
        }
        @if (confirmSubmit()) {
          <section class="confirm-panel aurelis-glass" role="alertdialog" aria-modal="false" aria-labelledby="confirm-heading">
            <h2 id="confirm-heading">Submit this expense claim?</h2><p>The backend will evaluate the current entries against the applicable expense policy. A BLOCK result will leave the claim in draft. Warnings are reviewed by Finance.</p>
            <div class="confirm-facts"><span><small>API claim total</small><strong>{{ current.totalAmount | currency:current.currency:'code':'1.2-2' }}</strong></span><span><small>Entries</small><strong>{{ entries().length }}</strong></span><span><small>Receipts attached</small><strong>{{ attachedReceiptCount() }}</strong></span></div>
            <div class="action-buttons"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="confirmSubmit.set(false)" [disabled]="busy()">Keep editing</button><button class="aurelis-btn aurelis-btn--primary" type="button" (click)="submitClaim()" [disabled]="busy() || evaluation()?.outcome === 'BLOCK'">{{ submitting() ? 'Submitting...' : 'Confirm submission' }}</button></div>
          </section>
        }
        @if (confirmReopen()) {
          <section class="confirm-panel aurelis-glass" role="alertdialog" aria-modal="false" aria-labelledby="reopen-heading"><h2 id="reopen-heading">Reopen this rejected claim?</h2><p>The claim returns to draft. Finance's previous rejection reason remains in the claim history.</p><div class="action-buttons"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="confirmReopen.set(false)" [disabled]="busy()">Cancel</button><button class="aurelis-btn aurelis-btn--primary" type="button" (click)="reopenClaim()" [disabled]="busy()">{{ reopening() ? 'Reopening...' : 'Confirm reopen' }}</button></div></section>
        }
        @if (current.status === 'DRAFT') {
          <section class="entries-section" aria-labelledby="entries-heading"><div class="section-heading"><div><p class="eyebrow">Claim contents</p><h2 id="entries-heading">Expense entries</h2></div><span>{{ entries().length }} entries</span></div>
            @if (entriesLoading()) { <p class="loading-note" role="status">Loading expense entries...</p> }
            @else if (entries().length === 0) { <div class="empty-note aurelis-glass-subtle">No expenses yet. Add the costs for this approved trip before submitting.</div> }
            @for (entry of entries(); track entry.id) {
              <article class="entry-card aurelis-card"><div class="entry-card__top"><div><span class="category">{{ entry.category }}</span><h3>{{ entry.amount | currency:entry.currency:'code':'1.2-2' }}</h3><p>{{ entry.expenseDate | date:'mediumDate' }}@if (entry.description) { | {{ entry.description }} }@if (entry.nights) { | {{ entry.nights }} night(s) }</p></div><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="editEntry(entry)" [disabled]="busy() || !travel()">Edit entry</button></div><app-expense-receipt-control [entryId]="entry.id" [receipt]="receipts()[entry.id] ?? null" [editable]="true" [metadataReady]="receiptMetadataReady()" [metadataError]="receiptMetadataError()" (uploaded)="receiptUploaded(entry.id, $event)" /></article>
            }
          </section>
          @if (editingEntry()) { <app-expense-entry-form [claimId]="current.id" [initial]="editingEntry()" [tripStart]="travel()?.startDate ?? null" [tripEnd]="travel()?.endDate ?? null" [nightsRequired]="nightsRequired()" [busy]="busy()" (saved)="saveEntry($event)" (cancel)="editingEntry.set(null)" /> }
          @else { <div class="add-entry-row"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="addEntry()" [disabled]="busy() || !travel()">Add expense entry</button></div> }
        } @else if (entriesLoading()) { <p class="loading-note" role="status">Loading expense entries...</p> }
        @else { <section class="entries-section"><div class="section-heading"><div><p class="eyebrow">Claim contents</p><h2>Submitted expense entries</h2></div><span>{{ entries().length }} entries</span></div>@if (!entries().length) { <div class="empty-note aurelis-glass-subtle">The API returned no entries for this claim.</div> }@for (entry of entries(); track entry.id) { <article class="entry-card aurelis-card"><div class="entry-card__top"><div><span class="category">{{ entry.category }}</span><h3>{{ entry.amount | currency:entry.currency:'code':'1.2-2' }}</h3><p>{{ entry.expenseDate | date:'mediumDate' }}@if (entry.description) { | {{ entry.description }} }@if (entry.nights) { | {{ entry.nights }} night(s) }</p></div></div><app-expense-receipt-control [entryId]="entry.id" [receipt]="receipts()[entry.id] ?? null" [editable]="false" [metadataReady]="receiptMetadataReady()" [metadataError]="receiptMetadataError()" /></article>}</section> }
        <app-expense-policy-panel [applicable]="applicablePolicy()" [evaluation]="evaluation()" />
      }
    </section>
  `,
  styles: [`
    .detail-page{display:grid;gap:var(--space-5);max-width:76rem;min-width:0}.back-link{color:var(--text-secondary);font-size:var(--text-sm)}.detail-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4)}.detail-heading h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}.detail-heading p:not(.eyebrow){margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm)}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.actions-panel{display:flex;align-items:center;justify-content:space-between;gap:var(--space-4);padding:var(--space-4);border-radius:var(--radius-lg)}.actions-panel strong{color:var(--text-primary);font-size:var(--text-sm)}.actions-panel p{margin:.3rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.action-buttons{display:flex;justify-content:flex-end;gap:var(--space-3);flex-wrap:wrap}.confirm-panel{display:grid;gap:var(--space-3);padding:var(--space-5);border-radius:var(--radius-xl)}.confirm-panel h2,.confirm-panel p{margin:0}.confirm-panel h2{color:var(--text-primary);font-size:var(--text-lg)}.confirm-panel p{color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.confirm-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:var(--space-3);padding:var(--space-3);border:1px solid var(--glass-border);border-radius:var(--radius-md)}.confirm-facts span{display:grid;gap:.25rem}.confirm-facts small{color:var(--text-muted);font-size:var(--text-xs)}.confirm-facts strong{color:var(--text-primary);font-size:var(--text-sm)}.entries-section{display:grid;gap:var(--space-3);min-width:0}.section-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-3)}.section-heading h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.section-heading>span{color:var(--text-secondary);font-size:var(--text-sm)}.entry-card{display:grid;gap:var(--space-3);min-width:0;padding:var(--space-4);border-radius:var(--radius-lg)}.entry-card__top{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--space-3)}.entry-card h3,.entry-card p{margin:.3rem 0 0}.entry-card h3{color:var(--text-primary);font-size:var(--text-lg)}.entry-card p{color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5;overflow-wrap:anywhere}.category{color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.06em}.add-entry-row{display:flex;justify-content:flex-start}.empty-note,.loading-note{margin:0;padding:var(--space-4);border-radius:var(--radius-lg);color:var(--text-secondary);font-size:var(--text-sm)}.loading{display:flex;align-items:center;justify-content:center;gap:var(--space-2);padding:var(--space-5);border-radius:var(--radius-lg);color:var(--text-secondary)}.text-button{margin-left:.5rem;color:var(--brand-primary);text-decoration:underline;background:none;border:0;cursor:pointer}@media(max-width:640px){.detail-heading,.actions-panel{align-items:stretch;flex-direction:column}.action-buttons{flex-direction:column-reverse}.action-buttons button{width:100%;justify-content:center}.entry-card__top{align-items:stretch;flex-direction:column}.entry-card__top>button{width:100%;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseClaimDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ExpenseApiService);
  private readonly policyApi = inject(ExpensePolicyApiService);
  private readonly travelApi = inject(TravelRequestApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly claimId = signal(0);
  protected readonly claim = signal<ExpenseClaimResponse | null>(null);
  protected readonly travel = signal<TravelRequestResponse | null>(null);
  protected readonly entries = signal<ExpenseEntryResponse[]>([]);
  protected readonly receipts = signal<Record<number, ReceiptResponse | null>>({});
  protected readonly receiptMetadataReady = signal(false);
  protected readonly receiptMetadataError = signal(false);
  protected readonly applicablePolicy = signal<ApplicableExpensePolicyResponse | null>(null);
  protected readonly evaluation = signal<ExpensePolicyEvaluationResponse | null>(null);
  protected readonly reimbursement = signal<ReimbursementResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly entriesLoading = signal(true);
  protected readonly previewing = signal(false);
  protected readonly submitting = signal(false);
  protected readonly reopening = signal(false);
  protected readonly busy = computed(() => this.submitting() || this.reopening() || this.savingEntry() || this.previewing());
  protected readonly savingEntry = signal(false);
  protected readonly editingEntry = signal<ExpenseEntryResponse | null>(null);
  protected readonly confirmSubmit = signal(false);
  protected readonly confirmReopen = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly attachedReceiptCount = computed(() => Object.values(this.receipts()).filter((receipt) => receipt !== null).length);
  protected readonly nightsRequired = computed(() => !!this.applicablePolicy()?.version?.rules.some((rule) => rule.ruleCode === 'MAX_PER_NIGHT' && rule.category === 'STAY'));

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.loading.set(false); this.error.set('The expense claim ID is invalid.'); return; }
    this.claimId.set(id);
    this.load();
  }

  protected load(): void {
    const id = this.claimId();
    if (!id) return;
    this.loading.set(true); this.entriesLoading.set(true); this.error.set(null); this.applicablePolicy.set(null);
    forkJoin({ claim: this.api.getClaim(id), entries: readAllPages((page) => this.api.listEntries(id, page, 100)) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ claim, entries }) => {
        this.claim.set(claim); this.entries.set(entries); this.evaluation.set(claim.expensePolicyEvaluation); this.loading.set(false); this.entriesLoading.set(false);
        this.receipts.set({}); this.receiptMetadataReady.set(false); this.receiptMetadataError.set(false);
        this.reimbursement.set(null);
        this.loadTravel(claim.travelRequestId);
        if (claim.status === 'DRAFT') this.loadApplicablePolicy(claim.travelRequestId);
        if (claim.status === 'APPROVED' || claim.status === 'REIMBURSED') this.loadReimbursement(id);
        this.loadReceiptMetadata(entries);
      },
      error: (error: unknown) => { this.loading.set(false); this.entriesLoading.set(false); this.error.set(apiErrorMessage(error, 'Unable to load this expense claim.')); },
    });
  }

  protected addEntry(): void { if (this.claim()?.status === 'DRAFT' && this.travel() && !this.busy()) this.editingEntry.set(null); }
  protected editEntry(entry: ExpenseEntryResponse): void { if (this.claim()?.status === 'DRAFT' && this.travel() && !this.busy()) this.editingEntry.set(entry); }

  protected saveEntry(request: ExpenseEntryRequest): void {
    const existing = this.editingEntry();
    if (this.claim()?.status !== 'DRAFT' || this.savingEntry()) return;
    this.savingEntry.set(true); this.actionError.set(null); this.success.set(null);
    const save$ = existing ? this.api.updateEntry(existing.id, request) : this.api.addEntry(request);
    save$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.savingEntry.set(false); this.editingEntry.set(null); this.success.set(existing ? 'Expense entry updated.' : 'Expense entry added.'); this.evaluation.set(null); this.load(); },
      error: (error: unknown) => { this.savingEntry.set(false); this.actionError.set(apiErrorMessage(error, 'Unable to save this expense entry.')); },
    });
  }

  protected previewPolicy(): void {
    if (this.claim()?.status !== 'DRAFT' || !this.entries().length || this.previewing()) return;
    this.previewing.set(true); this.actionError.set(null); this.success.set(null);
    this.policyApi.previewClaim(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (evaluation) => { this.evaluation.set(evaluation); this.previewing.set(false); this.success.set('Policy preview completed. Review the backend findings below.'); },
      error: (error: unknown) => { this.previewing.set(false); this.actionError.set(apiErrorMessage(error, 'Unable to preview the expense policy.')); },
    });
  }

  protected submitClaim(): void {
    if (this.claim()?.status !== 'DRAFT' || !this.confirmSubmit() || !this.entries().length || this.submitting() || this.evaluation()?.outcome === 'BLOCK') return;
    this.submitting.set(true); this.actionError.set(null); this.success.set(null);
    this.api.submitClaim(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim) => { this.claim.set(claim); this.evaluation.set(claim.expensePolicyEvaluation); this.submitting.set(false); this.confirmSubmit.set(false); this.success.set('Expense claim submitted for Finance review.'); this.load(); },
      error: (error: unknown) => {
        const evaluation = this.isExpenseEvaluation(error) ? error.error as ExpensePolicyEvaluationResponse : null;
        if (evaluation) this.evaluation.set(evaluation);
        this.submitting.set(false); this.confirmSubmit.set(false);
        this.actionError.set(evaluation ? `${evaluation.outcome}: ${evaluation.summary}` : apiErrorMessage(error, 'Unable to submit the expense claim. Review the current policy findings and try again.'));
        this.loadClaimOnly();
      },
    });
  }

  protected reopenClaim(): void {
    if (this.claim()?.status !== 'REJECTED' || !this.confirmReopen() || this.reopening()) return;
    this.reopening.set(true); this.actionError.set(null); this.success.set(null);
    this.api.reopenClaim(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim) => { this.claim.set(claim); this.evaluation.set(claim.expensePolicyEvaluation); this.reopening.set(false); this.confirmReopen.set(false); this.success.set('Claim reopened as a draft. Update the entries and submit when ready.'); this.loadApplicablePolicy(claim.travelRequestId); },
      error: (error: unknown) => { this.reopening.set(false); this.actionError.set(apiErrorMessage(error, 'Unable to reopen this claim.')); },
    });
  }

  protected receiptUploaded(entryId: number, receipt: ReceiptResponse): void { this.receipts.update((current) => ({ ...current, [entryId]: receipt })); this.success.set('Receipt attached to the expense entry.'); this.actionError.set(null); }

  private loadTravel(requestId: number): void {
    this.travelApi.getById(requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (travel) => this.travel.set(travel), error: (error: unknown) => { this.travel.set(null); this.actionError.set(apiErrorMessage(error, 'Unable to load the approved trip dates. Expense entry editing is unavailable until the trip details load.')); } });
  }

  private loadApplicablePolicy(requestId: number): void {
    this.policyApi.applicableForTravelRequest(requestId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (policy) => this.applicablePolicy.set(policy),
      error: (error: unknown) => this.actionError.set(apiErrorMessage(error, 'Unable to load applicable expense policy information.')),
    });
  }

  private loadReceiptMetadata(entries: readonly ExpenseEntryResponse[]): void {
    if (!entries.length) { this.receipts.set({}); this.receiptMetadataReady.set(true); return; }
    forkJoin(entries.map((entry) => this.api.getReceipt(entry.id).pipe(catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error)))))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (metadata) => {
        const map: Record<number, ReceiptResponse | null> = {};
        entries.forEach((entry, index) => map[entry.id] = metadata[index]);
        this.receipts.set(map); this.receiptMetadataReady.set(true);
      }, error: (error: unknown) => { this.receiptMetadataReady.set(true); this.receiptMetadataError.set(true); this.actionError.set(apiErrorMessage(error, 'Unable to load receipt metadata.')); } });
  }

  private loadClaimOnly(): void {
    this.api.getClaim(this.claimId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (claim) => { this.claim.set(claim); if (claim.expensePolicyEvaluation) this.evaluation.set(claim.expensePolicyEvaluation); },
      error: () => undefined,
    });
  }

  private loadReimbursement(claimId: number): void {
    this.api.getReimbursement(claimId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (payment) => this.reimbursement.set(payment),
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) { this.reimbursement.set(null); return; }
        this.actionError.set(apiErrorMessage(error, 'Unable to load reimbursement information.'));
      },
    });
  }

  private isExpenseEvaluation(error: unknown): error is HttpErrorResponse {
    if (!(error instanceof HttpErrorResponse) || error.status !== 422) return false;
    const body: unknown = error.error;
    return typeof body === 'object' && body !== null && 'outcome' in body && 'violations' in body && 'attemptNumber' in body;
  }
}
