import { TestBed } from '@angular/core/testing';
import { ExpenseEntryFormComponent } from './expense-entry-form.component';
import { ExpenseEntryRequest } from '../../../shared/models/expense.model';

describe('ExpenseEntryFormComponent', () => {
  it('requires nights only when the applicable stay rule requires them and emits the backend DTO', async () => {
    await TestBed.configureTestingModule({ imports: [ExpenseEntryFormComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ExpenseEntryFormComponent);
    fixture.componentRef.setInput('claimId', 8);
    fixture.componentRef.setInput('tripStart', '2026-08-10');
    fixture.componentRef.setInput('tripEnd', '2026-08-13');
    fixture.componentRef.setInput('nightsRequired', true);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      form: { controls: { nights: { hasError(name: string): boolean }; category: { setValue(value: string): void }; expenseDate: { setValue(value: string): void }; amount: { setValue(value: string): void }; description: { setValue(value: string): void } } };
      save: () => void;
    };
    const form = component.form as unknown as { controls: { category: { setValue(value: string): void }; expenseDate: { setValue(value: string): void }; amount: { setValue(value: string): void }; nights: { setValue(value: number | null): void }; description: { setValue(value: string): void } } };
    form.controls.category.setValue('STAY');
    form.controls.expenseDate.setValue('2026-08-11');
    form.controls.amount.setValue('1400.50');
    form.controls.description.setValue('Hotel night');
    component.save();
    expect(component.form.controls.nights.hasError('required')).toBe(true);

    let saved: ExpenseEntryRequest | null = null;
    fixture.componentInstance.saved.subscribe((request) => saved = request);
    form.controls.nights.setValue(2);
    component.save();
    expect(saved).toEqual({ claimId: 8, category: 'STAY', expenseDate: '2026-08-11', amount: 1400.5, currency: 'INR', description: 'Hotel night', nights: 2 });
  });

  it('rejects an expense date outside the approved trip dates', async () => {
    await TestBed.configureTestingModule({ imports: [ExpenseEntryFormComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ExpenseEntryFormComponent);
    fixture.componentRef.setInput('claimId', 8);
    fixture.componentRef.setInput('tripStart', '2026-08-10');
    fixture.componentRef.setInput('tripEnd', '2026-08-13');
    fixture.detectChanges();
    const instance = fixture.componentInstance as unknown as { form: { controls: { expenseDate: { setValue(value: string): void }; amount: { setValue(value: string): void } }; }; save: () => void };
    instance.form.controls.expenseDate.setValue('2026-08-14');
    instance.form.controls.amount.setValue('20');
    let saved = false;
    fixture.componentInstance.saved.subscribe(() => saved = true);
    instance.save();
    expect(saved).toBe(false);
  });
});
