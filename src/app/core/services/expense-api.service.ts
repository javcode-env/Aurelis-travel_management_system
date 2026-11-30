import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import {
  ExpenseClaimCreateRequest,
  ExpenseClaimReviewResponse,
  ExpenseClaimResponse,
  ExpenseEntryRequest,
  ExpenseEntryResponse,
  ReceiptResponse,
} from '../../shared/models/expense.model';
import { ReimbursementResponse } from '../../shared/models/dashboard.model';

@Injectable({
  providedIn: 'root',
})
export class ExpenseApiService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiBaseUrl;

  getClaim(claimId: number): Observable<ExpenseClaimResponse> {
    return this.http.get<ExpenseClaimResponse>(`${this.api}/expense-claims/${claimId}`);
  }

  createClaim(request: ExpenseClaimCreateRequest): Observable<ExpenseClaimResponse> {
    return this.http.post<ExpenseClaimResponse>(`${this.api}/expense-claims`, request);
  }

  listMyClaims(page = 0, size = 20): Observable<PageResponse<ExpenseClaimResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<ExpenseClaimResponse>>(`${this.api}/expense-claims`, {
      params,
    });
  }

  listMyReimbursements(page = 0, size = 20): Observable<PageResponse<ReimbursementResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<ReimbursementResponse>>(`${this.api}/reimbursements/mine`, {
      params,
    });
  }

  getClaimForRequest(requestId: number): Observable<ExpenseClaimResponse> {
    return this.http.get<ExpenseClaimResponse>(
      `${this.api}/travel-requests/${requestId}/expense-claim`,
    );
  }

  getReimbursement(claimId: number): Observable<ReimbursementResponse> {
    return this.http.get<ReimbursementResponse>(
      `${this.api}/expense-claims/${claimId}/reimbursement`,
    );
  }

  listEntries(
    claimId: number,
    page = 0,
    size = 50,
  ): Observable<PageResponse<ExpenseEntryResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<ExpenseEntryResponse>>(
      `${this.api}/expense-claims/${claimId}/entries`,
      { params },
    );
  }

  addEntry(request: ExpenseEntryRequest): Observable<ExpenseEntryResponse> {
    return this.http.post<ExpenseEntryResponse>(`${this.api}/expense-entries`, request);
  }

  updateEntry(entryId: number, request: ExpenseEntryRequest): Observable<ExpenseEntryResponse> {
    return this.http.patch<ExpenseEntryResponse>(`${this.api}/expense-entries/${entryId}`, request);
  }

  getReceipt(entryId: number): Observable<ReceiptResponse> {
    return this.http.get<ReceiptResponse>(`${this.api}/expense-entries/${entryId}/receipt`);
  }

  uploadReceipt(entryId: number, file: File): Observable<ReceiptResponse> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<ReceiptResponse>(
      `${this.api}/expense-entries/${entryId}/receipt`,
      body,
    );
  }

  downloadReceipt(entryId: number): Observable<Blob> {
    return this.http.get(`${this.api}/expense-entries/${entryId}/receipt/content`, {
      responseType: 'blob',
    });
  }

  submitClaim(claimId: number): Observable<ExpenseClaimResponse> {
    return this.http.post<ExpenseClaimResponse>(`${this.api}/expense-claims/${claimId}/submit`, null);
  }

  reopenClaim(claimId: number): Observable<ExpenseClaimResponse> {
    return this.http.post<ExpenseClaimResponse>(`${this.api}/expense-claims/${claimId}/reopen`, null);
  }

  getAdminClaimReview(claimId: number): Observable<ExpenseClaimReviewResponse> {
    return this.http.get<ExpenseClaimReviewResponse>(`${this.api}/admin/expense-claims/${claimId}`);
  }
}
