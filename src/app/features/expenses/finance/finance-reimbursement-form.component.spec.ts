import { TestBed } from '@angular/core/testing';
import { ExpenseClaimResponse, ReimbursementCreateRequest } from '../../../shared/models/expense.model';
import { FinanceReimbursementFormComponent } from './finance-reimbursement-form.component';

const approvedClaim: ExpenseClaimResponse = { id: 9, travelRequestId: 31, status: 'APPROVED', totalAmount: 1650.5, currency: 'INR', version: 3, firstSubmittedAt: '2026-08-01T10:00:00Z', submittedAt: '2026-08-03T10:00:00Z', approvedAt: '2026-08-04T10:00:00Z', decisionActorId: 4, decisionAt: '2026-08-04T10:00:00Z', decisionReason: null, expensePolicyEvaluation: null };

describe('FinanceReimbursementFormComponent', () => {
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [FinanceReimbursementFormComponent] }).compileComponents(); });

  it('allows only the API approved total and confirms before emitting the reimbursement DTO', () => {
    const fixture = TestBed.createComponent(FinanceReimbursementFormComponent);
    fixture.componentRef.setInput('claim', approvedClaim);
    fixture.detectChanges();
    let request: ReimbursementCreateRequest | null = null;
    fixture.componentInstance.submitted.subscribe((value) => request = value);
    const component = fixture.componentInstance as unknown as { form: { controls: { reference: { setValue(value: string): void }; reimbursementDate: { setValue(value: string): void } } }; review: () => void; submit: () => void; confirming: () => boolean };
    const amount = (fixture.nativeElement as HTMLElement).querySelector('input[readonly]') as HTMLInputElement;
    expect(amount.value).toContain('1,650.50');
    component.form.controls.reference.setValue('PAY-9');
    component.form.controls.reimbursementDate.setValue('2026-08-20');
    component.review();
    expect(component.confirming()).toBe(true);
    expect(request).toBeNull();
    component.submit();
    expect(request).toEqual({ amount: 1650.5, reference: 'PAY-9', reimbursementDate: '2026-08-20' });
  });

  it('blocks blank reference, future dates, and duplicate submits while busy', () => {
    const fixture = TestBed.createComponent(FinanceReimbursementFormComponent);
    fixture.componentRef.setInput('claim', approvedClaim);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as { form: { controls: { reference: { setValue(value: string): void }; reimbursementDate: { setValue(value: string): void } } }; review: () => void; submit: () => void; confirming: () => boolean };
    component.form.controls.reference.setValue('   ');
    component.form.controls.reimbursementDate.setValue('9999-12-31');
    component.review();
    expect(component.confirming()).toBe(false);
    component.form.controls.reference.setValue('PAY-9');
    component.form.controls.reimbursementDate.setValue('2026-08-20');
    component.review();
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    let emitted = false;
    fixture.componentInstance.submitted.subscribe(() => emitted = true);
    component.submit();
    expect(emitted).toBe(false);
  });
});
