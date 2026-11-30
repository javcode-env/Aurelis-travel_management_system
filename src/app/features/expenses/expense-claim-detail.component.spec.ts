import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { ExpenseClaimResponse, ExpensePolicyEvaluationResponse } from '../../shared/models/expense.model';
import { ExpenseClaimDetailComponent } from './expense-claim-detail.component';

describe('ExpenseClaimDetailComponent', () => {
  const claim: ExpenseClaimResponse = { id: 8, travelRequestId: 37, status: 'DRAFT', totalAmount: 1400, currency: 'INR', version: 1, firstSubmittedAt: null, submittedAt: null, approvedAt: null, decisionActorId: null, decisionAt: null, decisionReason: null, expensePolicyEvaluation: null };
  const evaluation: ExpensePolicyEvaluationResponse = { id: null, claimId: 8, attemptNumber: 1, policyId: null, policyVersionId: null, policyRevision: null, policyName: null, departmentId: null, departmentCode: null, departmentName: null, evaluatedAt: '2026-08-01T10:00:00Z', claimTotal: 1400, outcome: 'WARNING', summary: 'No applicable policy', warningAcknowledgement: null, violations: [] };
  let expenseApi: { getClaim: ReturnType<typeof vi.fn>; listEntries: ReturnType<typeof vi.fn>; submitClaim: ReturnType<typeof vi.fn>; getReceipt: ReturnType<typeof vi.fn>; addEntry: ReturnType<typeof vi.fn>; updateEntry: ReturnType<typeof vi.fn>; reopenClaim: ReturnType<typeof vi.fn>; uploadReceipt: ReturnType<typeof vi.fn>; downloadReceipt: ReturnType<typeof vi.fn> };
  let policyApi: { applicableForTravelRequest: ReturnType<typeof vi.fn>; previewClaim: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    expenseApi = {
      getClaim: vi.fn().mockReturnValue(of(claim)),
      listEntries: vi.fn().mockReturnValue(of({ items: [{ id: 3, claimId: 8, category: 'FOOD', expenseDate: '2026-08-11', amount: 1400, currency: 'INR', description: 'Dinner', nights: null }], page: 0, size: 100, totalElements: 1, totalPages: 1 })),
      submitClaim: vi.fn().mockReturnValue(of({ ...claim, status: 'PENDING_FINANCE_REVIEW', submittedAt: '2026-08-12T10:00:00Z' })),
      getReceipt: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 }))),
      addEntry: vi.fn(), updateEntry: vi.fn(), reopenClaim: vi.fn(), uploadReceipt: vi.fn(), downloadReceipt: vi.fn(),
    };
    policyApi = { applicableForTravelRequest: vi.fn().mockReturnValue(of({ policy: null, version: null, warning: true, warningCode: 'NO_APPLICABLE_POLICY', message: 'No policy applies' })), previewClaim: vi.fn().mockReturnValue(of(evaluation)) };
    await TestBed.configureTestingModule({
      imports: [ExpenseClaimDetailComponent],
      providers: [provideHttpClient(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '8' } } } }, { provide: ExpenseApiService, useValue: expenseApi }, { provide: ExpensePolicyApiService, useValue: policyApi }, { provide: TravelRequestApiService, useValue: { getById: () => of({ id: 37, employeeId: 4, departmentSnapshotId: 2, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations', destination: 'Hyderabad', purpose: 'Conference', startDate: '2026-08-10', endDate: '2026-08-12', tripTimezone: 'Asia/Kolkata', estimatedBudget: 8000, currency: 'INR', travelClass: 'ECONOMY', status: 'APPROVED', currentStage: null, submittedAt: '2026-07-01T10:00:00Z', createdAt: '', updatedAt: '' }) } }],
    }).compileComponents();
  });

  it('previews current policy without submitting the claim', () => {
    const fixture = TestBed.createComponent(ExpenseClaimDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as { previewPolicy: () => void };
    component.previewPolicy();
    expect(policyApi.previewClaim).toHaveBeenCalledWith(8);
    expect(expenseApi.submitClaim).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('NO_APPLICABLE_POLICY');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Submission remains available');
  });

  it('submits only after the separate confirmation action and handles a policy BLOCK response', () => {
    const fixture = TestBed.createComponent(ExpenseClaimDetailComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as unknown as { submitClaim: () => void; evaluation: () => ExpensePolicyEvaluationResponse | null; confirmSubmit: { set(value: boolean): void } };
    const openConfirmation = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Submit claim'));
    openConfirmation?.click();
    fixture.detectChanges();
    const confirm = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Confirm submission'));
    confirm?.click();
    expect(expenseApi.submitClaim).toHaveBeenCalledWith(8);

    const blockedFixture = TestBed.createComponent(ExpenseClaimDetailComponent);
    blockedFixture.detectChanges();
    const blockedComponent = blockedFixture.componentInstance as unknown as { submitClaim: () => void; evaluation: () => ExpensePolicyEvaluationResponse | null; confirmSubmit: { set(value: boolean): void } };
    const blocked: ExpensePolicyEvaluationResponse = { ...evaluation, outcome: 'BLOCK', summary: 'A blocking policy rule applies' };
    expenseApi.submitClaim.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: blocked })));
    blockedComponent.confirmSubmit.set(true);
    blockedComponent.submitClaim();
    expect(blockedComponent.evaluation()?.outcome).toBe('BLOCK');
    blockedFixture.detectChanges();
    blockedComponent.submitClaim();
    expect(expenseApi.submitClaim).toHaveBeenCalledTimes(2);
    expect((blockedFixture.nativeElement as HTMLElement).textContent).toContain('Submission is disabled');
  });

  it('reopens a rejected claim through the existing endpoint', () => {
    expenseApi.getClaim.mockReturnValue(of({ ...claim, status: 'REJECTED', decisionReason: 'Receipt description is unclear' }));
    expenseApi.reopenClaim.mockReturnValue(of({ ...claim, status: 'DRAFT', decisionReason: 'Receipt description is unclear' }));
    const fixture = TestBed.createComponent(ExpenseClaimDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as { reopenClaim: () => void; confirmReopen: { set(value: boolean): void } };
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Receipt description is unclear');
    component.confirmReopen.set(true);
    component.reopenClaim();
    expect(expenseApi.reopenClaim).toHaveBeenCalledWith(8);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Claim reopened as a draft');
  });
});
