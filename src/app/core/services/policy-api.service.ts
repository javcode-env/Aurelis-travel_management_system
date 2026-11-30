import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import {
  TravelPolicyCreateRequest,
  TravelPolicyResponse,
  TravelPolicyUpdateRequest,
} from '../../shared/models/policy.model';

@Injectable({
  providedIn: 'root',
})
export class PolicyApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/policies`;

  list(departmentId?: number, page = 0, size = 20): Observable<PageResponse<TravelPolicyResponse>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (departmentId !== undefined) {
      params = params.set('departmentId', departmentId);
    }
    return this.http.get<PageResponse<TravelPolicyResponse>>(this.base, { params });
  }

  getById(id: number, departmentId?: number): Observable<TravelPolicyResponse> {
    let params = new HttpParams();
    if (departmentId !== undefined) {
      params = params.set('departmentId', departmentId);
    }
    return this.http.get<TravelPolicyResponse>(`${this.base}/${id}`, { params });
  }

  create(request: TravelPolicyCreateRequest): Observable<TravelPolicyResponse> {
    return this.http.post<TravelPolicyResponse>(this.base, request);
  }

  revise(id: number, request: TravelPolicyUpdateRequest): Observable<TravelPolicyResponse> {
    return this.http.patch<TravelPolicyResponse>(`${this.base}/${id}`, request);
  }
}
