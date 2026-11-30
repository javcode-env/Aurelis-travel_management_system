import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExpenseClaimResponse, ReimbursementCreateRequest } from '../../../shared/models/expense.model';

@Component({
  selector: 'app-finance-reimbursement-form',
  standalone: true,
  imports: [CurrencyPipe, ReactiveFormsModule],
  template: `
    <section class="reimbursement-form aurelis-card" aria-labelledby="reimbursement-heading">
      <div><p class="eyebrow">Finance payout</p><h2 id="reimbursement-heading">Record full reimbursement</h2><p class="intro">This backend supports one full reimbursement per approved claim. Partial reimbursement is unavailable.</p></div>
      @if (!confirming()) {
        <form [formGroup]="form" (ngSubmit)="review()" novalidate>
          <label class="aurelis-field"><span class="aurelis-label">Approved claim total (INR)</span><input class="aurelis-input reimbursement-control" type="text" readonly aria-readonly="true" [value]="claim.totalAmount | currency:'INR':'code':'1.2-2'" /></label>
          <label class="aurelis-field"><span class="aurelis-label">Payment reference <span aria-hidden="true">*</span></span><input class="aurelis-input reimbursement-control" type="text" formControlName="reference" placeholder="Enter the finance payment reference" />@if (form.controls.reference.touched && !form.controls.reference.value.trim()) { <small class="aurelis-field-error">Enter a payment reference.</small> }</label>
          <label class="aurelis-field"><span class="aurelis-label">Reimbursement date <span aria-hidden="true">*</span></span><input class="aurelis-input reimbursement-control" type="date" [max]="today" formControlName="reimbursementDate" />@if (form.controls.reimbursementDate.touched && !form.controls.reimbursementDate.value) { <small class="aurelis-field-error">Choose a reimbursement date.</small> }@if (dateInFuture()) { <small class="aurelis-field-error">Date cannot be in the future.</small> }</label>
          <div class="actions"><button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="busy">Review reimbursement</button></div>
        </form>
      } @else {
        <div class="confirm-panel" role="alertdialog" aria-modal="false" aria-labelledby="confirm-reimbursement-heading"><h3 id="confirm-reimbursement-heading">Confirm full reimbursement</h3><p>{{ claim.totalAmount | currency:'INR':'code':'1.2-2' }} · {{ form.controls.reference.value.trim() }} · {{ form.controls.reimbursementDate.value }}</p><div class="actions"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="confirming.set(false)" [disabled]="busy">Back</button><button class="aurelis-btn aurelis-btn--primary" type="button" (click)="submit()" [disabled]="busy">{{ busy ? 'Recording...' : 'Record reimbursement' }}</button></div></div>
      }
    </section>
  `,
  styles: [`
    .reimbursement-form{display:grid;gap:var(--space-4);padding:var(--space-5);border-radius:var(--radius-xl)}h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.intro{margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}form{display:grid;gap:var(--space-3)}.reimbursement-control{width:100%;border:1px solid var(--input-border);border-radius:var(--radius-md);background:var(--input-bg);color:var(--text-primary);padding:.75rem .85rem;font:inherit}.reimbursement-control[readonly]{opacity:.8}.actions{display:flex;justify-content:flex-end;gap:var(--space-3)}.confirm-panel{display:grid;gap:var(--space-3);padding:var(--space-4);border:1px solid var(--glass-border);border-radius:var(--radius-lg);background:var(--glass-bg-subtle)}.confirm-panel h3,.confirm-panel p{margin:0}.confirm-panel h3{color:var(--text-primary);font-size:var(--text-base)}.confirm-panel p{color:var(--text-secondary);font-size:var(--text-sm);overflow-wrap:anywhere}@media(max-width:560px){.reimbursement-form{padding:var(--space-4)}.actions{flex-direction:column-reverse}.actions button{width:100%;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinanceReimbursementFormComponent {
  @Input({ required: true }) claim!: ExpenseClaimResponse;
  @Input() busy = false;
  @Output() readonly submitted = new EventEmitter<ReimbursementCreateRequest>();
  protected readonly confirming = signal(false);
  protected readonly today = this.localDate();
  protected readonly form = new FormGroup({
    reference: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    reimbursementDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected dateInFuture(): boolean { return !!this.form.controls.reimbursementDate.value && this.form.controls.reimbursementDate.value > this.today; }
  protected review(): void {
    this.form.markAllAsTouched();
    if (this.busy || this.claim?.status !== 'APPROVED' || this.form.invalid || this.dateInFuture() || this.claim.totalAmount <= 0) return;
    this.confirming.set(true);
  }
  protected submit(): void {
    if (this.busy || !this.confirming() || this.claim?.status !== 'APPROVED' || this.form.invalid || this.dateInFuture() || this.claim.totalAmount <= 0) return;
    this.submitted.emit({ amount: this.claim.totalAmount, reference: this.form.controls.reference.value.trim(), reimbursementDate: this.form.controls.reimbursementDate.value });
  }
  private localDate(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
