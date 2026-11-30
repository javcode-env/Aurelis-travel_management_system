import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import {
  ApprovalDecisionRequest,
  ApprovalReviewResponse,
  ApprovalStepResponse,
} from '../../shared/models/dashboard.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';

@Injectable({ providedIn: 'root' })
export class ApprovalApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/approvals`;

  managerQueue(page = 0, size = 20): Observable<PageResponse<TravelRequestResponse>> {
    return this.getPage(`${this.base}/manager/queue`, page, size);
  }

  managerHistory(page = 0, size = 20): Observable<PageResponse<ApprovalStepResponse>> {
    return this.getPage(`${this.base}/manager/history`, page, size);
  }

  managerDetails(requestId: number): Observable<TravelRequestResponse> {
    return this.http.get<TravelRequestResponse>(`${this.base}/manager/requests/${requestId}`);
  }

  managerDecision(
    requestId: number,
    body: ApprovalDecisionRequest,
  ): Observable<ApprovalStepResponse> {
    return this.http.post<ApprovalStepResponse>(
      `${this.base}/manager/requests/${requestId}/decision`,
      body,
    );
  }

  adminQueue(page = 0, size = 20): Observable<PageResponse<TravelRequestResponse>> {
    return this.getPage(`${this.base}/admin/queue`, page, size);
  }

  adminHistory(page = 0, size = 20): Observable<PageResponse<ApprovalStepResponse>> {
    return this.getPage(`${this.base}/admin/history`, page, size);
  }

  adminDetails(requestId: number): Observable<ApprovalReviewResponse> {
    return this.http.get<ApprovalReviewResponse>(`${this.base}/admin/requests/${requestId}`);
  }

  adminDecision(
    requestId: number,
    body: ApprovalDecisionRequest,
  ): Observable<ApprovalStepResponse> {
    return this.http.post<ApprovalStepResponse>(
      `${this.base}/admin/requests/${requestId}/decision`,
      body,
    );
  }

  private getPage<T>(url: string, page: number, size: number): Observable<PageResponse<T>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<T>>(url, { params });
  }
}
