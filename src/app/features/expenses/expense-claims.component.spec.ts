import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { ExpenseClaimsComponent } from './expense-claims.component';

describe('ExpenseClaimsComponent', () => {
  let api: { listMyClaims: ReturnType<typeof vi.fn> };
  beforeEach(async () => {
    api = { listMyClaims: vi.fn().mockReturnValue(of({ items: [
      { id: 11, travelRequestId: 4, status: 'DRAFT', totalAmount: 1200, currency: 'INR' },
      { id: 12, travelRequestId: 5, status: 'PENDING_FINANCE_REVIEW', totalAmount: 2500, currency: 'INR' },
    ], page: 0, size: 20, totalElements: 21, totalPages: 2 })) };
    await TestBed.configureTestingModule({ imports: [ExpenseClaimsComponent], providers: [provideHttpClient(), provideRouter([]), { provide: ExpenseApiService, useValue: api }] }).compileComponents();
  });

  it('loads only the employee claims page and supports current-page filters', () => {
    const fixture = TestBed.createComponent(ExpenseClaimsComponent);
    fixture.detectChanges();
    const instance = fixture.componentInstance as unknown as { query: { set(value: string): void }; status: { set(value: string): void } };
    const page = fixture.nativeElement as HTMLElement;
    expect(api.listMyClaims).toHaveBeenCalledWith(0, 20);
    expect(page.textContent).toContain('Claim #11');
    expect(page.textContent).toContain('Claim #12');
    instance.query.set('12');
    instance.status.set('PENDING_FINANCE_REVIEW');
    fixture.detectChanges();
    expect(page.textContent).toContain('Claim #12');
    expect(page.textContent).not.toContain('Claim #11');
  });

  it('requests the next server page through pagination', () => {
    api.listMyClaims.mockImplementation((page: number) => of({ items: page === 0 ? [{ id: 11, travelRequestId: 4, status: 'DRAFT', totalAmount: 1200, currency: 'INR' }] : [], page, size: 20, totalElements: 21, totalPages: 2 }));
    const fixture = TestBed.createComponent(ExpenseClaimsComponent);
    fixture.detectChanges();
    const next = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((button) => button.textContent?.includes('Next'));
    next?.click();
    expect(api.listMyClaims).toHaveBeenCalledWith(1, 20);
  });
});
