import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import { AuditEventResponse } from '../../shared/models/audit.model';
import {
  ExpenseClaimResponse,
  ExpenseClaimReviewResponse,
  ExpenseDecisionRequest,
  ReimbursementCreateRequest,
} from '../../shared/models/expense.model';
import { ReimbursementResponse } from '../../shared/models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class FinanceApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/finance`;

  reviewQueue(page = 0, size = 20): Observable<PageResponse<ExpenseClaimResponse>> {
    return this.getPage(`${this.base}/expense-claims`, page, size);
  }

  claimDetails(claimId: number): Observable<ExpenseClaimReviewResponse> {
    return this.http.get<ExpenseClaimReviewResponse>(`${this.base}/expense-claims/${claimId}`);
  }

  decide(claimId: number, request: ExpenseDecisionRequest): Observable<ExpenseClaimResponse> {
    return this.http.post<ExpenseClaimResponse>(
      `${this.base}/expense-claims/${claimId}/decision`,
      request,
    );
  }

  decisionHistory(page = 0, size = 20): Observable<PageResponse<AuditEventResponse>> {
    return this.getPage(`${this.base}/expense-decisions`, page, size);
  }

  reimbursements(page = 0, size = 20): Observable<PageResponse<ReimbursementResponse>> {
    return this.getPage(`${this.base}/reimbursements`, page, size);
  }

  createReimbursement(
    claimId: number,
    request: ReimbursementCreateRequest,
  ): Observable<ReimbursementResponse> {
    return this.http.post<ReimbursementResponse>(
      `${this.base}/expense-claims/${claimId}/reimbursement`,
      request,
    );
  }

  getReimbursement(claimId: number): Observable<ReimbursementResponse> {
    return this.http.get<ReimbursementResponse>(
      `${this.base}/expense-claims/${claimId}/reimbursement`,
    );
  }

  private getPage<T>(url: string, page: number, size: number): Observable<PageResponse<T>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<T>>(url, { params });
  }
}
