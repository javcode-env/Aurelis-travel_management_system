import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExpenseCategory, ExpenseEntryRequest, ExpenseEntryResponse } from '../../../shared/models/expense.model';

@Component({
  selector: 'app-expense-entry-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form class="entry-form aurelis-card" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="entry-form__heading"><div><p class="eyebrow">{{ initial ? 'Edit entry' : 'New entry' }}</p><h3>{{ initial ? 'Update expense' : 'Add an expense' }}</h3></div><span class="currency-tag">INR</span></div>
      <div class="entry-form__grid">
        <label class="aurelis-field"><span class="aurelis-label">Category</span><select class="aurelis-input entry-form__control" formControlName="category"><option value="FOOD">Food</option><option value="STAY">Stay</option><option value="TRANSPORT">Transport</option></select>@if (invalid('category')) { <small class="aurelis-field-error">Select a category.</small> }</label>
        <label class="aurelis-field"><span class="aurelis-label">Expense date</span><input class="aurelis-input entry-form__control" type="date" formControlName="expenseDate" [min]="tripStart || null" [max]="tripEnd || today" />@if (invalid('expenseDate')) { <small class="aurelis-field-error">Choose a date within the approved trip and not in the future.</small> }</label>
        <label class="aurelis-field"><span class="aurelis-label">Amount (INR)</span><input class="aurelis-input entry-form__control" type="text" inputmode="decimal" formControlName="amount" placeholder="0.00" />@if (invalid('amount')) { <small class="aurelis-field-error">Enter a positive amount with up to 13 digits and 2 decimal places.</small> }</label>
        @if (form.controls.category.value === 'STAY') {
          <label class="aurelis-field"><span class="aurelis-label">Nights {{ nightsRequired ? '(required by this policy)' : '(if applicable)' }}</span><input class="aurelis-input entry-form__control" type="number" min="1" step="1" formControlName="nights" placeholder="Number of nights" />@if (nightsRequired) { <small class="field-hint">The applicable expense policy has a per-night lodging rule.</small> }@if (invalid('nights')) { <small class="aurelis-field-error">Enter a positive whole number of nights.</small> }</label>
        }
        <label class="aurelis-field entry-form__description"><span class="aurelis-label">Description</span><textarea class="aurelis-input entry-form__control" formControlName="description" maxlength="1000" rows="3" placeholder="What was this expense for?"></textarea>@if (invalid('description')) { <small class="aurelis-field-error">Description must be 1,000 characters or fewer.</small> }</label>
      </div>
      @if (dateRangeError()) { <p class="aurelis-field-error" role="alert">Expense date must fall within the approved travel dates.</p> }
      <div class="entry-form__actions"><button class="aurelis-btn aurelis-btn--ghost" type="button" [disabled]="busy" (click)="cancel.emit()">Cancel</button><button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="busy">{{ busy ? 'Saving…' : initial ? 'Save changes' : 'Add expense' }}</button></div>
    </form>
  `,
  styles: [`
    .entry-form { display:grid; gap:var(--space-4); padding:var(--space-5); border-radius:var(--radius-xl); }
    .entry-form__heading { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    h3 { margin:0; color:var(--text-primary); font-size:var(--text-lg); }
    .currency-tag { padding:.35rem .65rem; border:1px solid var(--glass-border-strong); border-radius:999px; color:var(--text-primary); font-size:var(--text-xs); }
    .entry-form__grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-4); }
    .entry-form__control { width:100%; min-width:0; border:1px solid var(--input-border); border-radius:var(--radius-md); background:var(--input-bg); color:var(--text-primary); padding:.75rem .85rem; font:inherit; }
    textarea.entry-form__control { resize:vertical; }
    .entry-form__description { grid-column:1/-1; }
    .field-hint { color:var(--text-secondary); font-size:var(--text-xs); }
    .entry-form__actions { display:flex; justify-content:flex-end; gap:var(--space-3); }
    @media (max-width:620px) { .entry-form { padding:var(--space-4); } .entry-form__grid { grid-template-columns:1fr; } .entry-form__description { grid-column:auto; } .entry-form__actions { flex-direction:column-reverse; } .entry-form__actions button { width:100%; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseEntryFormComponent implements OnChanges {
  private readonly destroyRef = inject(DestroyRef);
  @Input({ required: true }) claimId = 0;
  @Input() initial: ExpenseEntryResponse | null = null;
  @Input() tripStart: string | null = null;
  @Input() tripEnd: string | null = null;
  @Input() nightsRequired = false;
  @Input() busy = false;
  @Output() readonly saved = new EventEmitter<ExpenseEntryRequest>();
  @Output() readonly cancel = new EventEmitter<void>();

  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly dateRangeError = () => {
    const value = this.form.controls.expenseDate.value;
    return !!value && ((!!this.tripStart && value < this.tripStart) || (!!this.tripEnd && value > this.tripEnd) || value > this.today);
  };
  protected readonly form = new FormGroup({
    category: new FormControl<ExpenseCategory>('FOOD', { nonNullable: true, validators: [Validators.required] }),
    expenseDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{1,13}(\.\d{1,2})?$/), (control) => Number(control.value) > 0 ? null : { positive: true }] }),
    nights: new FormControl<number | null>(null, [Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] }),
  });

  constructor() {
    this.form.controls.category.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((category) => {
      if (category !== 'STAY') this.form.controls.nights.setValue(null, { emitEvent: false });
      this.updateNightValidators();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initial']) {
      const value = this.initial;
      this.form.reset(value ? {
        category: value.category,
        expenseDate: value.expenseDate,
        amount: String(value.amount),
        nights: value.nights,
        description: value.description ?? '',
      } : { category: 'FOOD', expenseDate: '', amount: '', nights: null, description: '' });
    }
    if (changes['nightsRequired']) this.updateNightValidators();
  }

  protected invalid(field: 'category' | 'expenseDate' | 'amount' | 'nights' | 'description'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.dateRangeError() || this.busy) return;
    const value = this.form.getRawValue();
    const category = value.category as ExpenseCategory;
    this.saved.emit({
      claimId: this.claimId,
      category,
      expenseDate: value.expenseDate,
      amount: Number(value.amount),
      currency: 'INR',
      description: value.description.trim() || null,
      nights: category === 'STAY' && value.nights ? Number(value.nights) : null,
    });
  }

  private updateNightValidators(): void {
    const validators = [Validators.min(1), Validators.pattern(/^[1-9]\d*$/)];
    if (this.nightsRequired && this.form.controls.category.value === 'STAY') validators.push(Validators.required);
    this.form.controls.nights.setValidators(validators);
    this.form.controls.nights.updateValueAndValidity();
  }
}
