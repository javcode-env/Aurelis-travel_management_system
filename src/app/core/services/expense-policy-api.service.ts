import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import {
  ApplicableExpensePolicyResponse,
  ExpensePolicyEvaluationResponse,
  ExpensePolicyCreateRequest,
  ExpensePolicyResponse,
  ExpensePolicyUpdateRequest,
  ExpensePolicyVersionCreateRequest,
  ExpensePolicyVersionResponse,
  ExpensePolicyVersionUpdateRequest,
} from '../../shared/models/expense.model';

@Injectable({ providedIn: 'root' })
export class ExpensePolicyApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  private readonly adminBase = `${environment.apiBaseUrl}/admin/expense-policies`;

  applicableForTravelRequest(travelRequestId: number): Observable<ApplicableExpensePolicyResponse> {
    const params = new HttpParams().set('travelRequestId', travelRequestId);
    return this.http.get<ApplicableExpensePolicyResponse>(
      `${this.base}/expense-policies/applicable`,
      {
        params,
      },
    );
  }

  previewClaim(claimId: number): Observable<ExpensePolicyEvaluationResponse> {
    return this.http.post<ExpensePolicyEvaluationResponse>(
      `${this.base}/expense-claims/${claimId}/policy-evaluation/preview`,
      null,
    );
  }

  listAdminPolicies(page = 0, size = 20): Observable<PageResponse<ExpensePolicyResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<ExpensePolicyResponse>>(this.adminBase, { params });
  }

  getAdminPolicy(policyId: number): Observable<ExpensePolicyResponse> {
    return this.http.get<ExpensePolicyResponse>(`${this.adminBase}/${policyId}`);
  }

  createAdminPolicy(request: ExpensePolicyCreateRequest): Observable<ExpensePolicyResponse> {
    return this.http.post<ExpensePolicyResponse>(this.adminBase, request);
  }

  updateAdminPolicy(
    policyId: number,
    request: ExpensePolicyUpdateRequest,
  ): Observable<ExpensePolicyResponse> {
    return this.http.patch<ExpensePolicyResponse>(`${this.adminBase}/${policyId}`, request);
  }

  adminVersionHistory(policyId: number): Observable<ExpensePolicyVersionResponse[]> {
    return this.http.get<ExpensePolicyVersionResponse[]>(`${this.adminBase}/${policyId}/versions`);
  }

  createAdminVersion(
    policyId: number,
    request: ExpensePolicyVersionCreateRequest,
  ): Observable<ExpensePolicyVersionResponse> {
    return this.http.post<ExpensePolicyVersionResponse>(
      `${this.adminBase}/${policyId}/versions`,
      request,
    );
  }

  updateAdminVersion(
    policyId: number,
    versionId: number,
    request: ExpensePolicyVersionUpdateRequest,
  ): Observable<ExpensePolicyVersionResponse> {
    return this.http.patch<ExpensePolicyVersionResponse>(
      `${this.adminBase}/${policyId}/versions/${versionId}`,
      request,
    );
  }

  activateAdminVersion(
    policyId: number,
    versionId: number,
  ): Observable<ExpensePolicyVersionResponse> {
    return this.http.post<ExpensePolicyVersionResponse>(
      `${this.adminBase}/${policyId}/versions/${versionId}/activate`,
      null,
    );
  }

  deactivateAdminVersion(
    policyId: number,
    versionId: number,
  ): Observable<ExpensePolicyVersionResponse> {
    return this.http.post<ExpensePolicyVersionResponse>(
      `${this.adminBase}/${policyId}/versions/${versionId}/deactivate`,
      null,
    );
  }
}
