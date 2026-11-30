import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import { ApprovalStepResponse } from '../../shared/models/dashboard.model';
import {
  TravelRequestCreateRequest,
  TravelRequestResponse,
  TravelRequestSummaryResponse,
  TravelRequestUpdateRequest,
} from '../../shared/models/travel-request.model';

@Injectable({
  providedIn: 'root',
})
export class TravelRequestApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/travel-requests`;

  listMine(page = 0, size = 20): Observable<PageResponse<TravelRequestSummaryResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<TravelRequestSummaryResponse>>(this.base, { params });
  }

  create(request: TravelRequestCreateRequest): Observable<TravelRequestResponse> {
    return this.http.post<TravelRequestResponse>(this.base, request);
  }

  getById(id: number): Observable<TravelRequestResponse> {
    return this.http.get<TravelRequestResponse>(`${this.base}/${id}`);
  }

  updateDraft(id: number, request: TravelRequestUpdateRequest): Observable<TravelRequestResponse> {
    return this.http.patch<TravelRequestResponse>(`${this.base}/${id}`, request);
  }

  submit(id: number): Observable<TravelRequestResponse> {
    return this.http.post<TravelRequestResponse>(`${this.base}/${id}/submit`, null);
  }

  listApprovalSteps(
    id: number,
    page = 0,
    size = 20,
  ): Observable<PageResponse<ApprovalStepResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<ApprovalStepResponse>>(`${this.base}/${id}/approval-steps`, {
      params,
    });
  }
}
