import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import {
  StayRequest,
  StayResponse,
  TravelSegmentRequest,
  TravelSegmentResponse,
} from '../../shared/models/itinerary.model';

@Injectable({
  providedIn: 'root',
})
export class ItineraryApiService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiBaseUrl;

  // ── Segments ──

  addSegment(requestId: number, body: TravelSegmentRequest): Observable<TravelSegmentResponse> {
    return this.http.post<TravelSegmentResponse>(
      `${this.api}/travel-requests/${requestId}/segments`,
      body,
    );
  }

  listSegments(requestId: number, page = 0, size = 50): Observable<PageResponse<TravelSegmentResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<TravelSegmentResponse>>(
      `${this.api}/travel-requests/${requestId}/segments`,
      { params },
    );
  }

  updateSegment(segmentId: number, body: TravelSegmentRequest): Observable<TravelSegmentResponse> {
    return this.http.patch<TravelSegmentResponse>(
      `${this.api}/travel-segments/${segmentId}`,
      body,
    );
  }

  // ── Stays ──

  addStay(requestId: number, body: StayRequest): Observable<StayResponse> {
    return this.http.post<StayResponse>(
      `${this.api}/travel-requests/${requestId}/stays`,
      body,
    );
  }

  listStays(requestId: number, page = 0, size = 50): Observable<PageResponse<StayResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<StayResponse>>(
      `${this.api}/travel-requests/${requestId}/stays`,
      { params },
    );
  }

  updateStay(stayId: number, body: StayRequest): Observable<StayResponse> {
    return this.http.patch<StayResponse>(`${this.api}/stays/${stayId}`, body);
  }
}
