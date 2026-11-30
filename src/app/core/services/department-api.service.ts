import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import { DepartmentRequest, DepartmentResponse } from '../../shared/models/department.model';

@Injectable({
  providedIn: 'root',
})
export class DepartmentApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/departments`;

  list(page = 0, size = 50): Observable<PageResponse<DepartmentResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<DepartmentResponse>>(this.base, { params });
  }

  getById(id: number): Observable<DepartmentResponse> {
    return this.http.get<DepartmentResponse>(`${this.base}/${id}`);
  }

  create(request: DepartmentRequest): Observable<DepartmentResponse> {
    return this.http.post<DepartmentResponse>(this.base, request);
  }

  update(id: number, request: DepartmentRequest): Observable<DepartmentResponse> {
    return this.http.patch<DepartmentResponse>(`${this.base}/${id}`, request);
  }
}
