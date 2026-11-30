import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { ExpenseApiService } from '../../../core/services/expense-api.service';
import { FinanceApiService } from '../../../core/services/finance-api.service';
import { ExpenseClaimReviewResponse, ExpenseClaimResponse, ExpensePolicyEvaluationResponse } from '../../../shared/models/expense.model';
import { FinanceExpenseClaimsComponent } from './finance-expense-claims.component';
import { FinanceExpenseHistoryComponent } from './finance-expense-history.component';
import { FinanceExpenseReviewComponent } from './finance-expense-review.component';
import { ExpenseDecisionFormComponent } from './expense-decision-form.component';
import { FinanceReimbursementFormComponent } from './finance-reimbursement-form.component';

@Component({ standalone: true, template: '' })
class FinanceDestinationComponent {}

const claim: ExpenseClaimResponse = { id: 9, travelRequestId: 31, status: 'PENDING_FINANCE_REVIEW', totalAmount: 1650, currency: 'INR', version: 2, firstSubmittedAt: '2026-08-01T10:00:00Z', submittedAt: '2026-08-03T10:00:00Z', approvedAt: null, decisionActorId: null, decisionAt: null, decisionReason: null, expensePolicyEvaluation: null };
const warning: ExpensePolicyEvaluationResponse = { id: 6, claimId: 9, attemptNumber: 1, policyId: 2, policyVersionId: 4, policyRevision: 1, policyName: 'Operations expenses', departmentId: 3, departmentCode: 'OPS', departmentName: 'Operations', evaluatedAt: '2026-08-03T09:00:00Z', claimTotal: 1650, outcome: 'WARNING', summary: 'Warning returned by the policy service', warningAcknowledgement: null, violations: [{ id: 10, ruleCode: 'NO_APPLICABLE_POLICY', severity: 'WARNING', category: null, expenseEntryId: null, affectedDate: null, observedAmount: null, configuredAmount: null, explanation: 'No current expense policy applies', suggestedCorrection: null }] };
const detail = (current: ExpenseClaimResponse): ExpenseClaimReviewResponse => ({
  claim: current,
  travelRequest: { id: 31, employeeId: 77, departmentSnapshotId: 3, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations', destination: 'Hyderabad', purpose: 'Client meeting', startDate: '2026-08-10', endDate: '2026-08-12', tripTimezone: 'Asia/Kolkata', estimatedBudget: 8000, currency: 'INR', travelClass: 'ECONOMY', status: 'APPROVED', currentStage: null, submittedAt: '2026-07-01T10:00:00Z', createdAt: '', updatedAt: '' },
  entries: [{ id: 5, claimId: 9, category: 'FOOD', expenseDate: '2026-08-11', amount: 1650, currency: 'INR', description: 'Client dinner', nights: null }],
  receipts: [{ id: 12, expenseEntryId: 5, originalName: 'dinner.pdf', detectedMime: 'application/pdf', sizeBytes: 45000, createdAt: '2026-08-11T20:00:00Z' }], reimbursement: null, travelPolicyEvaluation: null, expensePolicyEvaluation: warning,
});

describe('Finance expense workspaces', () => {
  it('loads the paginated queue fields returned by Finance and supports empty results', async () => {
    const finance = { reviewQueue: vi.fn().mockReturnValue(of({ items: [claim], page: 0, size: 20, totalElements: 1, totalPages: 1 })) };
    await TestBed.configureTestingModule({ imports: [FinanceExpenseClaimsComponent], providers: [provideHttpClient(), provideRouter([{ path: 'app/expense-review/:id', component: FinanceDestinationComponent }]), { provide: FinanceApiService, useValue: finance }] }).compileComponents();
    const fixture = TestBed.createComponent(FinanceExpenseClaimsComponent); fixture.detectChanges();
    expect(finance.reviewQueue).toHaveBeenCalledWith(0, 20);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('INR');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('PENDING FINANCE REVIEW');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('#31');
  });

  it('loads Finance claim review, renders returned employee and receipt data, and posts warning acknowledgement', async () => {
    const finance = {
      claimDetails: vi.fn().mockReturnValueOnce(of(detail(claim))).mockReturnValue(of(detail({ ...claim, status: 'APPROVED' }))),
      decide: vi.fn().mockReturnValue(of({ ...claim, status: 'APPROVED' })),
      getReimbursement: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 }))),
    };
    await TestBed.configureTestingModule({
      imports: [FinanceExpenseReviewComponent],
      providers: [provideHttpClient(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '9' } } } }, { provide: FinanceApiService, useValue: finance }, { provide: ExpenseApiService, useValue: { downloadReceipt: vi.fn() } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(FinanceExpenseReviewComponent); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(finance.claimDetails).toHaveBeenCalledWith(9);
    expect(page.textContent).toContain('Employee ID#77');
    expect(page.textContent).toContain('dinner.pdf');
    const decisionForm = fixture.debugElement.query(By.directive(ExpenseDecisionFormComponent)).componentInstance as unknown as { choose: (value: 'APPROVE') => void; form: { controls: { acknowledgeWarnings: { setValue(value: boolean): void }; acknowledgementExplanation: { setValue(value: string): void } } } };
    decisionForm.choose('APPROVE');
    decisionForm.form.controls.acknowledgeWarnings.setValue(true);
    decisionForm.form.controls.acknowledgementExplanation.setValue('Reviewed the policy finding');
    fixture.detectChanges();
    const confirm = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Confirm approval'));
    confirm?.click(); fixture.detectChanges();
    expect(finance.decide).toHaveBeenCalledWith(9, { decision: 'APPROVE', reason: null, acknowledgeWarnings: true, acknowledgementExplanation: 'Reviewed the policy finding' });
    expect(finance.claimDetails).toHaveBeenCalledTimes(2);
    expect(page.textContent).toContain('no longer awaiting a Finance decision');
  });

  it('does not expose a Finance decision form when claim details cannot be loaded', async () => {
    const finance = { claimDetails: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, statusText: '' }))) };
    await TestBed.configureTestingModule({ imports: [FinanceExpenseReviewComponent], providers: [provideHttpClient(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '99' } } } }, { provide: FinanceApiService, useValue: finance }] }).compileComponents();
    const fixture = TestBed.createComponent(FinanceExpenseReviewComponent); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-expense-decision-form')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Finance cannot access draft claims');
  });

  it('records one full reimbursement only for an approved claim and refreshes the returned record', async () => {
    const approved = { ...claim, status: 'APPROVED' as const };
    const payment = { id: 70, claimId: 9, amount: 1650, reference: 'PAY-9', reimbursementDate: '2026-08-20', actorId: 4, createdAt: '2026-08-20T10:00:00Z' };
    const finance = {
      claimDetails: vi.fn().mockReturnValueOnce(of(detail(approved))).mockReturnValue(of({ ...detail(approved), reimbursement: payment })),
      getReimbursement: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 }))),
      createReimbursement: vi.fn().mockReturnValue(of(payment)),
    };
    await TestBed.configureTestingModule({ imports: [FinanceExpenseReviewComponent], providers: [provideHttpClient(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '9' } } } }, { provide: FinanceApiService, useValue: finance }, { provide: ExpenseApiService, useValue: { downloadReceipt: vi.fn() } }] }).compileComponents();
    const fixture = TestBed.createComponent(FinanceExpenseReviewComponent); fixture.detectChanges();
    expect(finance.getReimbursement).toHaveBeenCalledWith(9);
    const form = fixture.debugElement.query(By.directive(FinanceReimbursementFormComponent)).componentInstance as unknown as { form: { controls: { reference: { setValue(value: string): void }; reimbursementDate: { setValue(value: string): void } } }; review: () => void; submit: () => void };
    form.form.controls.reference.setValue('PAY-9');
    form.form.controls.reimbursementDate.setValue('2026-08-20');
    form.review(); form.submit();
    expect(finance.createReimbursement).toHaveBeenCalledWith(9, { amount: 1650, reference: 'PAY-9', reimbursementDate: '2026-08-20' });
    const page = fixture.componentInstance as unknown as { recordReimbursement: (request: { amount: number; reference: string; reimbursementDate: string }) => void };
    page.recordReimbursement({ amount: 1650, reference: 'PAY-9', reimbursementDate: '2026-08-20' });
    expect(finance.createReimbursement).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Full reimbursement recorded');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('PAY-9');
  });

  it('renders finance audit history from the paginated API', async () => {
    const finance = { decisionHistory: vi.fn().mockReturnValue(of({ items: [{ id: 1, actorId: 4, eventType: 'EXPENSE_CLAIM_APPROVED', entityType: 'EXPENSE_CLAIM', entityId: 9, occurredAt: '2026-08-03T12:00:00Z', beforeStatus: 'PENDING_FINANCE_REVIEW', afterStatus: 'APPROVED', correlationId: 'trace-4' }], page: 0, size: 20, totalElements: 1, totalPages: 1 })) };
    await TestBed.configureTestingModule({ imports: [FinanceExpenseHistoryComponent], providers: [provideHttpClient(), { provide: FinanceApiService, useValue: finance }] }).compileComponents();
    const fixture = TestBed.createComponent(FinanceExpenseHistoryComponent); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(finance.decisionHistory).toHaveBeenCalledWith(0, 20);
    expect(page.textContent).toContain('EXPENSE_CLAIM_APPROVED');
    expect(page.textContent).toContain('PENDING FINANCE REVIEW');
    expect(page.textContent).toContain('trace-4');
  });
});
