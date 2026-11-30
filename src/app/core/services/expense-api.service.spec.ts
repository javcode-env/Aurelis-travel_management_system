import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ExpenseApiService } from './expense-api.service';
import { ExpensePolicyApiService } from './expense-policy-api.service';
import { FinanceApiService } from './finance-api.service';

describe('expense API services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('creates claims, lists employee claims, and submits or reopens only on supported routes', () => {
    const api = TestBed.inject(ExpenseApiService);
    api.createClaim({ travelRequestId: 37 }).subscribe();
    api.listMyClaims(1, 20).subscribe();
    api.listMyReimbursements(0, 20).subscribe();
    api.submitClaim(9).subscribe();
    api.reopenClaim(10).subscribe();

    const create = http.expectOne('/api/v1/expense-claims');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ travelRequestId: 37 });
    create.flush({});
    const list = http.expectOne('/api/v1/expense-claims?page=1&size=20');
    expect(list.request.method).toBe('GET');
    list.flush({ items: [], page: 1, size: 20, totalElements: 0, totalPages: 0 });
    const reimbursements = http.expectOne('/api/v1/reimbursements/mine?page=0&size=20');
    expect(reimbursements.request.method).toBe('GET');
    reimbursements.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    const submit = http.expectOne('/api/v1/expense-claims/9/submit');
    expect(submit.request.method).toBe('POST');
    expect(submit.request.body).toBeNull();
    submit.flush({});
    const reopen = http.expectOne('/api/v1/expense-claims/10/reopen');
    expect(reopen.request.method).toBe('POST');
    expect(reopen.request.body).toBeNull();
    reopen.flush({});
  });

  it('uses the exact entry fields, claim preview, and private receipt routes', () => {
    const api = TestBed.inject(ExpenseApiService);
    const entry = { claimId: 9, category: 'STAY' as const, expenseDate: '2026-08-10', amount: 1250, currency: 'INR' as const, description: 'Lodging', nights: 1 };
    api.addEntry(entry).subscribe();
    api.updateEntry(22, entry).subscribe();
    api.getReceipt(22).subscribe();
    api.uploadReceipt(22, new File(['pdf'], 'receipt.pdf', { type: 'application/pdf' })).subscribe();
    api.downloadReceipt(22).subscribe();

    const add = http.expectOne('/api/v1/expense-entries');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual(entry);
    add.flush({});
    const update = http.expectOne('/api/v1/expense-entries/22');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual(entry);
    update.flush({});
    const metadata = http.expectOne((request) => request.url === '/api/v1/expense-entries/22/receipt' && request.method === 'GET');
    metadata.flush({});
    const upload = http.expectOne('/api/v1/expense-entries/22/receipt');
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body).toBeInstanceOf(FormData);
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(File);
    expect(upload.request.headers.has('Content-Type')).toBe(false);
    upload.flush({});
    const download = http.expectOne('/api/v1/expense-entries/22/receipt/content');
    expect(download.request.responseType).toBe('blob');
    download.flush(new Blob(['receipt']));

    api.getClaimForRequest(37).subscribe();
    api.getReimbursement(9).subscribe();
    api.getAdminClaimReview(42).subscribe();
    const claim = http.expectOne('/api/v1/travel-requests/37/expense-claim');
    expect(claim.request.method).toBe('GET');
    claim.flush({});
    const reimbursement = http.expectOne('/api/v1/expense-claims/9/reimbursement');
    expect(reimbursement.request.method).toBe('GET'); reimbursement.flush({});
    const adminReview = http.expectOne('/api/v1/admin/expense-claims/42');
    expect(adminReview.request.method).toBe('GET'); adminReview.flush({});
  });

  it('uses the applicable-policy and advisory preview endpoints', () => {
    const api = TestBed.inject(ExpensePolicyApiService);
    api.applicableForTravelRequest(37).subscribe();
    api.previewClaim(9).subscribe();
    const applicable = http.expectOne('/api/v1/expense-policies/applicable?travelRequestId=37');
    expect(applicable.request.method).toBe('GET');
    applicable.flush({ policy: null, version: null, warning: true, warningCode: 'NO_APPLICABLE_POLICY', message: 'No active policy' });
    const preview = http.expectOne('/api/v1/expense-claims/9/policy-evaluation/preview');
    expect(preview.request.method).toBe('POST');
    expect(preview.request.body).toBeNull();
    preview.flush({});
  });

  it('uses Finance queue, detail, decision, and decision history contracts', () => {
    const api = TestBed.inject(FinanceApiService);
    const decision = { decision: 'APPROVE' as const, reason: null, acknowledgeWarnings: true, acknowledgementExplanation: 'Reviewed the warning' };
    api.reviewQueue(0, 20).subscribe();
    api.claimDetails(9).subscribe();
    api.decide(9, decision).subscribe();
    api.decisionHistory(2, 20).subscribe();
    api.reimbursements(1, 20).subscribe();
    api.getReimbursement(9).subscribe();
    api.createReimbursement(9, { amount: 1650, reference: 'PAY-9', reimbursementDate: '2026-08-20' }).subscribe();
    const queue = http.expectOne('/api/v1/finance/expense-claims?page=0&size=20');
    expect(queue.request.method).toBe('GET'); queue.flush({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    const detail = http.expectOne('/api/v1/finance/expense-claims/9');
    expect(detail.request.method).toBe('GET'); detail.flush({});
    const decide = http.expectOne('/api/v1/finance/expense-claims/9/decision');
    expect(decide.request.method).toBe('POST'); expect(decide.request.body).toEqual(decision); decide.flush({});
    const history = http.expectOne('/api/v1/finance/expense-decisions?page=2&size=20');
    expect(history.request.method).toBe('GET'); history.flush({ items: [], page: 2, size: 20, totalElements: 0, totalPages: 0 });
    const reimbursements = http.expectOne('/api/v1/finance/reimbursements?page=1&size=20');
    expect(reimbursements.request.method).toBe('GET'); reimbursements.flush({ items: [], page: 1, size: 20, totalElements: 0, totalPages: 0 });
    const reimbursement = http.expectOne((request) => request.url === '/api/v1/finance/expense-claims/9/reimbursement' && request.method === 'GET');
    expect(reimbursement.request.method).toBe('GET'); reimbursement.flush({});
    const createReimbursement = http.expectOne((request) => request.url === '/api/v1/finance/expense-claims/9/reimbursement' && request.method === 'POST');
    expect(createReimbursement.request.method).toBe('POST');
    expect(createReimbursement.request.body).toEqual({ amount: 1650, reference: 'PAY-9', reimbursementDate: '2026-08-20' });
    createReimbursement.flush({});
  });
});
