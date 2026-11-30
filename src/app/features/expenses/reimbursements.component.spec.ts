import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthFacadeService } from '../auth/services/auth-facade.service';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { FinanceApiService } from '../../core/services/finance-api.service';
import { ReimbursementsComponent } from './reimbursements.component';

const page = { items: [{ id: 7, claimId: 42, amount: 1650, reference: 'PAY-42', reimbursementDate: '2026-08-20', actorId: 4, createdAt: '2026-08-20T10:00:00Z' }], page: 0, size: 20, totalElements: 1, totalPages: 1 };

describe('ReimbursementsComponent', () => {
  it('loads only the employee reimbursement history', async () => {
    const employee = { listMyReimbursements: vi.fn().mockReturnValue(of(page)) };
    const finance = { reimbursements: vi.fn() };
    await TestBed.configureTestingModule({ imports: [ReimbursementsComponent], providers: [provideHttpClient(), provideRouter([]), { provide: AuthFacadeService, useValue: { roleHints: () => ['EMPLOYEE'] } }, { provide: ExpenseApiService, useValue: employee }, { provide: FinanceApiService, useValue: finance }] }).compileComponents();
    const fixture = TestBed.createComponent(ReimbursementsComponent); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(employee.listMyReimbursements).toHaveBeenCalledWith(0, 20);
    expect(finance.reimbursements).not.toHaveBeenCalled();
    expect(element.textContent).toContain('My reimbursements');
    expect(element.textContent).toContain('PAY-42');
    expect(element.textContent).toContain('INR');
  });

  it('loads Finance reimbursement records only for a Finance role', async () => {
    const employee = { listMyReimbursements: vi.fn() };
    const finance = { reimbursements: vi.fn().mockReturnValue(of(page)) };
    await TestBed.configureTestingModule({ imports: [ReimbursementsComponent], providers: [provideHttpClient(), provideRouter([]), { provide: AuthFacadeService, useValue: { roleHints: () => ['FINANCE'] } }, { provide: ExpenseApiService, useValue: employee }, { provide: FinanceApiService, useValue: finance }] }).compileComponents();
    const fixture = TestBed.createComponent(ReimbursementsComponent); fixture.detectChanges();
    expect(finance.reimbursements).toHaveBeenCalledWith(0, 20);
    expect(employee.listMyReimbursements).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Finance workspace');
  });
});
