// ──────────────────────────────────────────────────────────────
// Reporting DTOs — mirrors backend dto/reporting/*
// ──────────────────────────────────────────────────────────────

import { TravelRequestSummaryResponse } from './travel-request.model';

export interface TravelReportResponse {
  readonly fromDate: string;
  readonly toDate: string;
  readonly totalRequests: number;
  readonly totalEstimatedBudget: number;
  readonly currency: string;
  readonly requests: TravelRequestSummaryResponse[];
}

export interface ExpenseReportResponse {
  readonly fromDate: string;
  readonly toDate: string;
  readonly claimCount: number;
  readonly entryCount: number;
  readonly totalExpenses: number;
  readonly totalReimbursements: number;
  readonly currency: string;
}
