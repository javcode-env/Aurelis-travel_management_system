import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { ExpenseClaimCreateComponent } from './expense-claim-create.component';

@Component({ standalone: true, template: '' })
class ExpenseDestinationComponent {}

describe('ExpenseClaimCreateComponent', () => {
  const claimsPage = { items: [{ id: 50, travelRequestId: 2, status: 'DRAFT', totalAmount: 100, currency: 'INR', version: 0, firstSubmittedAt: null, submittedAt: null, approvedAt: null, decisionActorId: null, decisionAt: null, decisionReason: null, expensePolicyEvaluation: null }], page: 0, size: 100, totalElements: 1, totalPages: 1 };
  const tripsPage = { items: [
    { id: 1, destination: 'Chennai', startDate: '2026-08-10', endDate: '2026-08-12', estimatedBudget: 10000, currency: 'INR', status: 'APPROVED', currentStage: null, submittedAt: null },
    { id: 2, destination: 'Pune', startDate: '2026-08-10', endDate: '2026-08-12', estimatedBudget: 8000, currency: 'INR', status: 'APPROVED', currentStage: null, submittedAt: null },
    { id: 3, destination: 'Delhi', startDate: '2026-08-10', endDate: '2026-08-12', estimatedBudget: 9000, currency: 'INR', status: 'PENDING_MANAGER', currentStage: 'MANAGER', submittedAt: null },
  ], page: 0, size: 100, totalElements: 3, totalPages: 1 };
  let expenseApi: { listMyClaims: ReturnType<typeof vi.fn>; createClaim: ReturnType<typeof vi.fn> };
  let travelApi: { listMine: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    expenseApi = { listMyClaims: vi.fn().mockReturnValue(of(claimsPage)), createClaim: vi.fn().mockReturnValue(of({ id: 99 })) };
    travelApi = { listMine: vi.fn().mockReturnValue(of(tripsPage)) };
    await TestBed.configureTestingModule({
      imports: [ExpenseClaimCreateComponent],
      providers: [provideHttpClient(), provideRouter([{ path: 'app/expenses/:id', component: ExpenseDestinationComponent }]), { provide: ExpenseApiService, useValue: expenseApi }, { provide: TravelRequestApiService, useValue: travelApi }],
    }).compileComponents();
  });

  it('offers only approved trips that do not already have an employee claim', () => {
    const fixture = TestBed.createComponent(ExpenseClaimCreateComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Chennai');
    expect(page.textContent).not.toContain('Pune');
    expect(page.textContent).not.toContain('Delhi');
    expect(page.querySelectorAll('button')).toHaveLength(1);
    expect(expenseApi.listMyClaims).toHaveBeenCalledWith(0, 100);
    expect(travelApi.listMine).toHaveBeenCalledWith(0, 100);
  });

  it('creates the backend claim for the selected eligible travel request', () => {
    const fixture = TestBed.createComponent(ExpenseClaimCreateComponent);
    fixture.detectChanges();
    const button = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((candidate) => candidate.textContent?.includes('Create claim'));
    button?.click();
    expect(expenseApi.createClaim).toHaveBeenCalledWith({ travelRequestId: 1 });
  });
});
