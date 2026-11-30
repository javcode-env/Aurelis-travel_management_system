import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ExpenseReportResponse, TravelReportResponse } from '../../shared/models/reporting.model';

@Injectable({
  providedIn: 'root',
})
export class ReportingApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/reports`;

  travelReport(from: string, to: string): Observable<TravelReportResponse> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<TravelReportResponse>(`${this.base}/travel`, { params });
  }

  expenseReport(from: string, to: string): Observable<ExpenseReportResponse> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<ExpenseReportResponse>(`${this.base}/expenses`, { params });
  }
}
