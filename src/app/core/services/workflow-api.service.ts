import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WorkflowDefinitionRequest, WorkflowDefinitionResponse } from '../../shared/models/workflow.model';

@Injectable({
  providedIn: 'root',
})
export class WorkflowApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/workflows`;

  getForDepartment(departmentId: number, activeOnly = false): Observable<WorkflowDefinitionResponse> {
    const params = new HttpParams().set('activeOnly', activeOnly);
    return this.http.get<WorkflowDefinitionResponse>(`${this.base}/${departmentId}`, { params });
  }

  createOrReplace(request: WorkflowDefinitionRequest): Observable<WorkflowDefinitionResponse> {
    return this.http.post<WorkflowDefinitionResponse>(this.base, request);
  }
}
