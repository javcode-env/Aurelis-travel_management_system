import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PageResponse } from '../../shared/models/api.model';
import { AuditEventResponse } from '../../shared/models/audit.model';

@Injectable({
  providedIn: 'root',
})
export class AuditApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/audit`;

  entityTimeline(
    entityType: string,
    entityId: number,
    page = 0,
    size = 20,
  ): Observable<PageResponse<AuditEventResponse>> {
    const params = new HttpParams()
      .set('entityType', entityType)
      .set('entityId', entityId)
      .set('page', page)
      .set('size', size);
    return this.http.get<PageResponse<AuditEventResponse>>(this.base, { params });
  }

  actorTimeline(actorId: number, page = 0, size = 20): Observable<PageResponse<AuditEventResponse>> {
    const params = new HttpParams()
      .set('actorId', actorId)
      .set('page', page)
      .set('size', size);
    return this.http.get<PageResponse<AuditEventResponse>>(this.base, { params });
  }
}
