import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ExpenseApiService } from '../../../core/services/expense-api.service';
import { ExpenseClaimReviewResponse } from '../../../shared/models/expense.model';
import { AdminExpenseLookupComponent } from './admin-expense-lookup.component';
import { AdminExpenseDetailComponent } from './admin-expense-detail.component';

@Component({ standalone: true, template: '' })
class AdminDestinationComponent {}

const adminReview: ExpenseClaimReviewResponse = {
  claim: { id: 42, travelRequestId: 31, status: 'REIMBURSED', totalAmount: 1650, currency: 'INR', version: 4, firstSubmittedAt: '2026-08-01T10:00:00Z', submittedAt: '2026-08-03T10:00:00Z', approvedAt: '2026-08-04T10:00:00Z', decisionActorId: 4, decisionAt: '2026-08-04T10:00:00Z', decisionReason: null, expensePolicyEvaluation: null },
  travelRequest: { id: 31, employeeId: 77, departmentSnapshotId: 3, departmentCodeSnapshot: 'OPS', departmentNameSnapshot: 'Operations', destination: 'Hyderabad', purpose: 'Client meeting', startDate: '2026-08-10', endDate: '2026-08-12', tripTimezone: 'Asia/Kolkata', estimatedBudget: 8000, currency: 'INR', travelClass: 'ECONOMY', status: 'APPROVED', currentStage: null, submittedAt: '2026-07-01T10:00:00Z', createdAt: '', updatedAt: '' },
  entries: [{ id: 5, claimId: 42, category: 'FOOD', expenseDate: '2026-08-11', amount: 1650, currency: 'INR', description: 'Client dinner', nights: null }],
  receipts: [{ id: 12, expenseEntryId: 5, originalName: 'dinner.pdf', detectedMime: 'application/pdf', sizeBytes: 45000, createdAt: '2026-08-11T20:00:00Z' }],
  reimbursement: { id: 70, claimId: 42, amount: 1650, reference: 'PAY-42', reimbursementDate: '2026-08-20', actorId: 4, createdAt: '2026-08-20T10:00:00Z' }, travelPolicyEvaluation: null, expensePolicyEvaluation: null,
};

describe('Admin expense oversight', () => {
  it('requires a known claim ID and performs no expense enumeration', async () => {
    await TestBed.configureTestingModule({ imports: [AdminExpenseLookupComponent], providers: [provideRouter([{ path: 'app/admin-expenses/:id', component: AdminDestinationComponent }])] }).compileComponents();
    const fixture = TestBed.createComponent(AdminExpenseLookupComponent); fixture.detectChanges();
    const instance = fixture.componentInstance as unknown as { form: { controls: { claimId: { setValue(value: number): void } } }; openClaim: () => void };
    const router = TestBed.inject((await import('@angular/router')).Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    instance.openClaim();
    expect(navigate).not.toHaveBeenCalled();
    instance.form.controls.claimId.setValue(42);
    instance.openClaim();
    expect(navigate).toHaveBeenCalledWith(['/app/admin-expenses', 42]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('does not provide an Admin expense list endpoint');
  });

  it('renders permitted claim data read-only without Finance or employee mutation controls', async () => {
    const api = { getAdminClaimReview: vi.fn().mockReturnValue(of(adminReview)), downloadReceipt: vi.fn().mockReturnValue(of(new Blob(['receipt']))) };
    await TestBed.configureTestingModule({ imports: [AdminExpenseDetailComponent], providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '42' } } } }, { provide: ExpenseApiService, useValue: api }] }).compileComponents();
    const fixture = TestBed.createComponent(AdminExpenseDetailComponent); fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(api.getAdminClaimReview).toHaveBeenCalledWith(42);
    expect(page.textContent).toContain('Employee ID#77');
    expect(page.textContent).toContain('PAY-42');
    expect(page.textContent).toContain('dinner.pdf');
    expect(page.querySelector('input[type="file"]')).toBeNull();
    expect(page.querySelector('app-expense-decision-form')).toBeNull();
    const buttons = [...page.querySelectorAll('button')].map((button) => button.textContent ?? '');
    expect(buttons.some((label) => /Approve|Reject|Reimburse|Edit/i.test(label))).toBe(false);
  });

  it('surfaces a backend 403 and does not render claim details', async () => {
    const api = { getAdminClaimReview: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Forbidden by API' } }))) };
    await TestBed.configureTestingModule({ imports: [AdminExpenseDetailComponent], providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '42' } } } }, { provide: ExpenseApiService, useValue: api }] }).compileComponents();
    const fixture = TestBed.createComponent(AdminExpenseDetailComponent); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('You do not have permission');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-expense-claim-summary')).toBeNull();
  });
});
