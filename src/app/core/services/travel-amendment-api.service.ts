import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AmendmentQueueResponse,
  TravelAmendmentDecisionRequest,
  TravelAmendmentCreateRequest,
  TravelAmendmentResponse,
  TravelAmendmentUpdateRequest,
  TravelItineraryVersionResponse,
} from '../../shared/models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class TravelAmendmentApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/approvals`;

  managerQueue(): Observable<AmendmentQueueResponse> {
    return this.http.get<AmendmentQueueResponse>(`${this.base}/manager/amendments/queue`);
  }

  adminQueue(): Observable<AmendmentQueueResponse> {
    return this.http.get<AmendmentQueueResponse>(`${this.base}/admin/amendments/queue`);
  }

  managerDecision(
    id: number,
    body: TravelAmendmentDecisionRequest,
  ): Observable<TravelAmendmentResponse> {
    return this.http.post<TravelAmendmentResponse>(
      `${this.base}/manager/amendments/${id}/decision`,
      body,
    );
  }

  adminDecision(
    id: number,
    body: TravelAmendmentDecisionRequest,
  ): Observable<TravelAmendmentResponse> {
    return this.http.post<TravelAmendmentResponse>(
      `${this.base}/admin/amendments/${id}/decision`,
      body,
    );
  }

  createForRequest(
    requestId: number,
    body: TravelAmendmentCreateRequest,
  ): Observable<TravelAmendmentResponse> {
    return this.http.post<TravelAmendmentResponse>(
      `${environment.apiBaseUrl}/travel-requests/${requestId}/amendments`,
      body,
    );
  }

  listForRequest(requestId: number): Observable<readonly TravelAmendmentResponse[]> {
    return this.http.get<readonly TravelAmendmentResponse[]>(
      `${environment.apiBaseUrl}/travel-requests/${requestId}/amendments`,
    );
  }

  getById(id: number): Observable<TravelAmendmentResponse> {
    return this.http.get<TravelAmendmentResponse>(
      `${environment.apiBaseUrl}/travel-amendments/${id}`,
    );
  }

  updateDraft(id: number, body: TravelAmendmentUpdateRequest): Observable<TravelAmendmentResponse> {
    return this.http.patch<TravelAmendmentResponse>(
      `${environment.apiBaseUrl}/travel-amendments/${id}`,
      body,
    );
  }

  submitDraft(id: number): Observable<TravelAmendmentResponse> {
    return this.http.post<TravelAmendmentResponse>(
      `${environment.apiBaseUrl}/travel-amendments/${id}/submit`,
      null,
    );
  }

  cancelDraft(id: number): Observable<TravelAmendmentResponse> {
    return this.http.post<TravelAmendmentResponse>(
      `${environment.apiBaseUrl}/travel-amendments/${id}/cancel`,
      null,
    );
  }

  listItineraryVersions(requestId: number): Observable<readonly TravelItineraryVersionResponse[]> {
    return this.http.get<readonly TravelItineraryVersionResponse[]>(
      `${environment.apiBaseUrl}/travel-requests/${requestId}/itinerary/versions`,
    );
  }
}
