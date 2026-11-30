import { StayRequest, TravelSegmentRequest } from './itinerary.model';
import { TravelClassCode } from './travel-request.model';

export interface ApprovalStepResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly stepOrder: number;
  readonly stage: string;
  readonly assignedUserId: number | null;
  readonly assignedRoleId: number | null;
  readonly status: string;
  readonly version: number;
  readonly decisionActorId: number | null;
  readonly decisionAt: string | null;
  readonly decisionComment: string | null;
  readonly justification: string | null;
}

/** Mirrors the backend ApprovalDecisionRequest DTO. */
export interface ApprovalDecisionRequest {
  readonly status: 'APPROVE' | 'REJECT';
  readonly decisionComment: string | null;
}

export interface PolicyViolationResponse {
  readonly id: number;
  readonly ruleCode: string;
  readonly explanation: string;
  readonly observedValue: string;
  readonly allowedValue: string;
}

export interface PolicyEvaluationResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly policyId: number;
  readonly policyRevision: number;
  readonly policyName: string;
  readonly budgetLimit: number;
  readonly allowedClassesCsv: string;
  readonly evaluatedAt: string;
  readonly violations: readonly PolicyViolationResponse[];
}

/** Mirrors the backend ApprovalReviewResponse returned to Admins. */
export interface ApprovalReviewResponse {
  readonly request: import('./travel-request.model').TravelRequestResponse;
  readonly managerDecision: ApprovalStepResponse;
  readonly policyEvaluation: PolicyEvaluationResponse | null;
}

export interface TravelAmendmentSnapshot {
  readonly destination: string;
  readonly purpose: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly tripTimezone: string;
  readonly estimatedBudget: number;
  readonly currency: string;
  readonly travelClass: TravelClassCode | 'FIRST';
  readonly segments: readonly TravelSegmentRequest[];
  readonly stays: readonly StayRequest[];
}

export interface TravelAmendmentDecisionResponse {
  readonly stage: string;
  readonly decision: string;
  readonly actorId: number | null;
  readonly reason: string | null;
  readonly decidedAt: string | null;
}

export interface TravelAmendmentResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly createdById: number;
  readonly status: string;
  readonly reason: string;
  readonly baseRequestVersion: number;
  readonly proposedItinerary: TravelAmendmentSnapshot;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly submittedAt: string | null;
  readonly decisions: readonly TravelAmendmentDecisionResponse[];
}

export interface TravelAmendmentCreateRequest {
  readonly reason: string;
  readonly proposedItinerary: TravelAmendmentSnapshot;
}

/** Mirrors the backend TravelAmendmentDecisionRequest DTO. */
export interface TravelAmendmentDecisionRequest {
  readonly decision: 'APPROVE' | 'REJECT';
  readonly reason: string | null;
}

export type TravelAmendmentUpdateRequest = TravelAmendmentCreateRequest;

export interface TravelItineraryVersionResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly revision: number;
  readonly amendmentId: number | null;
  readonly snapshot: TravelAmendmentSnapshot;
  readonly createdById: number;
  readonly createdAt: string;
}

export interface ReimbursementResponse {
  readonly id: number;
  readonly claimId: number;
  readonly amount: number;
  readonly reference: string;
  readonly reimbursementDate: string;
  readonly actorId: number;
  readonly createdAt: string;
}

export interface AmendmentQueueResponse {
  readonly items: readonly TravelAmendmentResponse[];
}
