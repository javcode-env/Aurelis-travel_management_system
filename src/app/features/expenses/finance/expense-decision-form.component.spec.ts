import { TestBed } from '@angular/core/testing';
import { ExpenseDecisionRequest, ExpensePolicyEvaluationResponse } from '../../../shared/models/expense.model';
import { ExpenseDecisionFormComponent } from './expense-decision-form.component';

const evaluation = (outcome: 'PASS' | 'WARNING' | 'BLOCK'): ExpensePolicyEvaluationResponse => ({
  id: 1, claimId: 8, attemptNumber: 1, policyId: 3, policyVersionId: 4, policyRevision: 1, policyName: 'Travel policy', departmentId: 2, departmentCode: 'OPS', departmentName: 'Operations', evaluatedAt: '2026-08-01T10:00:00Z', claimTotal: 1400, outcome, summary: 'Returned by backend', warningAcknowledgement: null, violations: [],
});

describe('ExpenseDecisionFormComponent', () => {
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [ExpenseDecisionFormComponent] }).compileComponents(); });

  it('confirms approval when there are no warnings', () => {
    const fixture = TestBed.createComponent(ExpenseDecisionFormComponent);
    fixture.componentRef.setInput('evaluation', evaluation('PASS'));
    fixture.detectChanges();
    let submitted: ExpenseDecisionRequest | null = null;
    fixture.componentInstance.decision.subscribe((request) => submitted = request);
    const approve = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((button) => button.textContent?.includes('Approve claim'));
    approve?.click(); fixture.detectChanges();
    const confirm = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((button) => button.textContent?.includes('Confirm approval'));
    expect((confirm as HTMLButtonElement).disabled).toBe(false);
    confirm?.click();
    expect(submitted).toEqual({ decision: 'APPROVE', reason: null, acknowledgeWarnings: false, acknowledgementExplanation: null });
  });

  it('requires explicit warning acknowledgement and a nonblank explanation', () => {
    const fixture = TestBed.createComponent(ExpenseDecisionFormComponent);
    fixture.componentRef.setInput('evaluation', evaluation('WARNING'));
    fixture.detectChanges();
    let submitted: ExpenseDecisionRequest | null = null;
    fixture.componentInstance.decision.subscribe((request) => submitted = request);
    const instance = fixture.componentInstance as unknown as { choose: (decision: 'APPROVE') => void; confirmDecision: () => void; form: { controls: { acknowledgeWarnings: { setValue(value: boolean): void }; acknowledgementExplanation: { setValue(value: string): void } } } };
    instance.choose('APPROVE');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('requires explicit acknowledgement');
    instance.form.controls.acknowledgeWarnings.setValue(true);
    instance.confirmDecision();
    expect(submitted).toBeNull();
    instance.form.controls.acknowledgementExplanation.setValue('Reviewed against the trip context');
    instance.confirmDecision();
    expect(submitted).toEqual({ decision: 'APPROVE', reason: null, acknowledgeWarnings: true, acknowledgementExplanation: 'Reviewed against the trip context' });
  });

  it('blocks approval for BLOCK findings and requires a rejection reason', () => {
    const fixture = TestBed.createComponent(ExpenseDecisionFormComponent);
    fixture.componentRef.setInput('evaluation', evaluation('BLOCK'));
    fixture.detectChanges();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    expect((buttons.find((button) => button.textContent?.includes('Approve claim')) as HTMLButtonElement).disabled).toBe(true);
    let submitted: ExpenseDecisionRequest | null = null;
    fixture.componentInstance.decision.subscribe((request) => submitted = request);
    const instance = fixture.componentInstance as unknown as { choose: (decision: 'REJECT') => void; confirmDecision: () => void; form: { controls: { reason: { setValue(value: string): void } } } };
    instance.choose('REJECT');
    instance.form.controls.reason.setValue('   ');
    instance.confirmDecision();
    expect(submitted).toBeNull();
    instance.form.controls.reason.setValue('The blocking violation needs correction');
    instance.confirmDecision();
    expect(submitted).toEqual({ decision: 'REJECT', reason: 'The blocking violation needs correction', acknowledgeWarnings: false, acknowledgementExplanation: null });
  });
});
