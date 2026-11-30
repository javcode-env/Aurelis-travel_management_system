// ──────────────────────────────────────────────────────────────
// Travel Request DTOs — mirrors backend dto/travel/*
// ──────────────────────────────────────────────────────────────

export interface TravelRequestSummaryResponse {
  readonly id: number;
  readonly destination: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly estimatedBudget: number;
  readonly currency: string;
  readonly status: string;
  readonly currentStage: string | null;
  readonly submittedAt: string | null;
}

export type TravelClassCode = 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS';

export interface TravelRequestCreateRequest {
  readonly destination: string;
  readonly purpose: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly tripTimezone: string;
  readonly estimatedBudget: number;
  readonly currency: 'INR';
  readonly travelClass: TravelClassCode;
}

export interface TravelRequestResponse {
  readonly id: number;
  readonly employeeId: number;
  readonly departmentSnapshotId: number;
  readonly departmentCodeSnapshot: string;
  readonly departmentNameSnapshot: string;
  readonly destination: string;
  readonly purpose: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly tripTimezone: string;
  readonly estimatedBudget: number;
  readonly currency: string;
  readonly travelClass: TravelClassCode;
  readonly status: string;
  readonly currentStage: string | null;
  readonly submittedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TravelRequestUpdateRequest {
  readonly destination?: string;
  readonly purpose?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly tripTimezone?: string;
  readonly estimatedBudget?: number;
  readonly currency?: string;
  readonly travelClass?: string;
}
