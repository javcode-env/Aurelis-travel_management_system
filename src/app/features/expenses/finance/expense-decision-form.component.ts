import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExpenseDecisionRequest, ExpensePolicyEvaluationResponse } from '../../../shared/models/expense.model';

@Component({
  selector: 'app-expense-decision-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="decision-card aurelis-card" aria-labelledby="decision-heading">
      <div><p class="eyebrow">Finance action</p><h2 id="decision-heading">Review decision</h2><p class="intro">Your decision is recorded against the submitted claim. The API remains authoritative for the claim state.</p></div>
      @if (!selected()) {
        <div class="decision-options"><button class="aurelis-btn aurelis-btn--primary" type="button" (click)="choose('APPROVE')" [disabled]="busy || blocking()">Approve claim</button><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="choose('REJECT')" [disabled]="busy">Reject claim</button></div>
        @if (blocking()) { <div class="aurelis-alert aurelis-alert--error" role="alert">This claim has a BLOCK policy outcome. Finance acknowledgement cannot override blocking violations; the claim cannot be approved.</div> }
      } @else {
        <form [formGroup]="form" (ngSubmit)="confirmDecision()" novalidate>
          <div class="decision-review" [class.decision-review--reject]="selected() === 'REJECT'"><strong>{{ selected() === 'APPROVE' ? 'Confirm claim approval' : 'Confirm claim rejection' }}</strong><p>{{ selected() === 'APPROVE' ? 'Approve this submitted expense claim for reimbursement processing.' : 'Provide the reason that will be returned to the employee.' }}</p></div>
          @if (selected() === 'REJECT') { <label class="aurelis-field"><span class="aurelis-label">Rejection reason <span aria-hidden="true">*</span></span><textarea class="aurelis-input decision-control" rows="4" formControlName="reason" placeholder="Explain what needs to change"></textarea>@if (form.controls.reason.invalid && form.controls.reason.touched) { <small class="aurelis-field-error">Enter a rejection reason.</small> }</label> }
          @if (selected() === 'APPROVE' && warnings()) {
            <div class="aurelis-alert aurelis-alert--warning" role="status">This evaluation contains warnings. Approval requires explicit acknowledgement and an explanation.</div>
            <label class="ack-check"><input type="checkbox" formControlName="acknowledgeWarnings" /><span>I reviewed the policy warnings and acknowledge them for this approval.</span></label>
            <label class="aurelis-field"><span class="aurelis-label">Acknowledgement explanation <span aria-hidden="true">*</span></span><textarea class="aurelis-input decision-control" rows="3" formControlName="acknowledgementExplanation" placeholder="Explain why the warning is acknowledged"></textarea>@if (form.controls.acknowledgementExplanation.touched && !form.controls.acknowledgementExplanation.value.trim()) { <small class="aurelis-field-error">Enter an acknowledgement explanation.</small> }</label>
          }
          <div class="decision-options"><button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="cancel()" [disabled]="busy">Back</button><button class="aurelis-btn" [class.aurelis-btn--primary]="selected() === 'APPROVE'" [class.aurelis-btn--danger]="selected() === 'REJECT'" type="submit" [disabled]="!canConfirm()">{{ busy ? 'Saving decision...' : (selected() === 'APPROVE' ? 'Confirm approval' : 'Confirm rejection') }}</button></div>
        </form>
      }
    </section>
  `,
  styles: [`
    .decision-card{display:grid;gap:var(--space-4);padding:var(--space-5);border-radius:var(--radius-xl)}h2{margin:0;color:var(--text-primary);font-size:var(--text-lg)}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}.intro{margin:.4rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.decision-card form{display:grid;gap:var(--space-3)}.decision-review{display:grid;gap:.3rem;padding:var(--space-3);border:1px solid var(--glass-border);border-radius:var(--radius-md);background:var(--glass-bg-subtle)}.decision-review strong{color:var(--text-primary);font-size:var(--text-sm)}.decision-review p{margin:0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.5}.decision-review--reject{border-color:var(--warning-border)}.decision-control{width:100%;border:1px solid var(--input-border);border-radius:var(--radius-md);background:var(--input-bg);color:var(--text-primary);padding:.75rem .85rem;font:inherit;resize:vertical}.ack-check{display:flex;align-items:flex-start;gap:.65rem;color:var(--text-primary);font-size:var(--text-sm);line-height:1.5}.ack-check input{margin-top:.2rem;accent-color:var(--brand-primary)}.decision-options{display:flex;justify-content:flex-end;gap:var(--space-3);flex-wrap:wrap}.aurelis-btn--danger{border:1px solid var(--error-border);background:color-mix(in srgb,var(--error-border) 30%,transparent);color:var(--error-text)}.aurelis-btn--danger:hover{background:color-mix(in srgb,var(--error-border) 45%,transparent)}@media(max-width:560px){.decision-card{padding:var(--space-4)}.decision-options{flex-direction:column-reverse}.decision-options button{width:100%;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseDecisionFormComponent {
  @Input() evaluation: ExpensePolicyEvaluationResponse | null = null;
  @Input() busy = false;
  @Output() readonly decision = new EventEmitter<ExpenseDecisionRequest>();
  protected readonly selected = signal<'APPROVE' | 'REJECT' | null>(null);
  protected readonly form = new FormGroup({
    reason: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    acknowledgeWarnings: new FormControl(false, { nonNullable: true }),
    acknowledgementExplanation: new FormControl('', { nonNullable: true }),
  });
  protected choose(decision: 'APPROVE' | 'REJECT'): void {
    if (this.busy || (decision === 'APPROVE' && this.blocking())) return;
    this.form.reset({ reason: '', acknowledgeWarnings: false, acknowledgementExplanation: '' });
    this.selected.set(decision);
  }
  protected cancel(): void { if (!this.busy) { this.selected.set(null); this.form.reset({ reason: '', acknowledgeWarnings: false, acknowledgementExplanation: '' }); } }
  protected warnings(): boolean { return this.evaluation?.outcome === 'WARNING' || !!this.evaluation?.violations.some((finding) => finding.severity === 'WARNING'); }
  protected blocking(): boolean { return this.evaluation?.outcome === 'BLOCK' || !!this.evaluation?.violations.some((finding) => finding.severity === 'BLOCK'); }
  protected canConfirm(): boolean {
    if (!this.selected() || this.busy) return false;
    if (this.selected() === 'REJECT') return !!this.form.controls.reason.value.trim();
    if (this.blocking()) return false;
    return !this.warnings() || (this.form.controls.acknowledgeWarnings.value && !!this.form.controls.acknowledgementExplanation.value.trim());
  }
  protected confirmDecision(): void {
    const decision = this.selected();
    if (!decision || !this.canConfirm()) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    this.decision.emit({ decision, reason: decision === 'REJECT' ? value.reason.trim() : null, acknowledgeWarnings: decision === 'APPROVE' && this.warnings() ? value.acknowledgeWarnings : false, acknowledgementExplanation: decision === 'APPROVE' && this.warnings() ? value.acknowledgementExplanation.trim() : null });
  }
}
