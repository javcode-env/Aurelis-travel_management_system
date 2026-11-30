import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import { UserRole } from '../../shared/models/role.model';
import { UserCreateRequest, UserResponse, UserUpdateRequest } from '../../shared/models/user.model';

@Injectable({
  providedIn: 'root',
})
export class UserApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/users`;
  private readonly adminUsersBase = `${environment.apiBaseUrl}/admin/users`;

  getMyProfile(): Observable<UserResponse> {
    return this.http.get<UserResponse>(`${this.base}/me`);
  }

  updateMyProfile(request: UserUpdateRequest): Observable<UserResponse> {
    return this.http.patch<UserResponse>(`${this.base}/me`, request);
  }

  getById(id: number): Observable<UserResponse> {
    return this.http.get<UserResponse>(`${this.base}/${id}`);
  }

  listByDepartment(
    departmentId: number,
    page = 0,
    size = 20,
  ): Observable<PageResponse<UserResponse>> {
    const params = new HttpParams()
      .set('departmentId', departmentId)
      .set('page', page)
      .set('size', size);
    return this.http.get<PageResponse<UserResponse>>(this.base, { params });
  }

  create(request: UserCreateRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(this.base, request);
  }

  updateAdministration(id: number, request: UserUpdateRequest): Observable<UserResponse> {
    return this.http.patch<UserResponse>(`${this.base}/${id}`, request);
  }

  assignRole(id: number, roleCode: UserRole): Observable<void> {
    return this.http.post<void>(`${this.adminUsersBase}/${id}/roles`, { roleCode });
  }
}
