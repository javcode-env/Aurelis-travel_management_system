import type { PolicyEvaluationResponse, ReimbursementResponse } from './dashboard.model';
import type { TravelRequestResponse } from './travel-request.model';

export type ExpenseClaimStatus =
  'DRAFT' | 'PENDING_FINANCE_REVIEW' | 'APPROVED' | 'REJECTED' | 'REIMBURSED';
export type ExpenseCategory = 'FOOD' | 'STAY' | 'TRANSPORT';
export type ExpensePolicyOutcome = 'PASS' | 'WARNING' | 'BLOCK';
export type ExpenseFindingSeverity = 'WARNING' | 'BLOCK';
export type ExpensePolicyRuleType =
  'MAX_PER_ENTRY' | 'MAX_PER_DAY' | 'MAX_PER_NIGHT' | 'RECEIPT_REQUIRED_ABOVE' | 'MAX_CLAIM';
export type ExpensePolicyLimitScope = 'ENTRY' | 'DAY' | 'NIGHT' | 'CLAIM';
export type ExpensePolicyEnforcementLevel = 'BLOCK' | 'WARNING';

export interface ExpensePolicyCreateRequest {
  readonly name: string;
  readonly departmentId: number | null;
}

export interface ExpensePolicyUpdateRequest {
  readonly name: string;
}

export interface ExpensePolicyRuleRequest {
  readonly ruleCode: string;
  readonly ruleType: ExpensePolicyRuleType;
  readonly category: ExpenseCategory | null;
  readonly limitScope: ExpensePolicyLimitScope;
  readonly configuredAmount: number;
  readonly currency: 'INR';
  readonly enforcementLevel: ExpensePolicyEnforcementLevel;
}

export interface ExpensePolicyVersionCreateRequest {
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly rules: readonly ExpensePolicyRuleRequest[];
}

/** Null date fields are treated as "unchanged" by the backend update service. */
export interface ExpensePolicyVersionUpdateRequest {
  readonly effectiveFrom?: string;
  readonly effectiveTo?: string;
  readonly rules?: readonly ExpensePolicyRuleRequest[];
}

export interface ExpenseClaimCreateRequest {
  readonly travelRequestId: number;
}

export interface ExpensePolicyAcknowledgementResponse {
  readonly actorId: number | null;
  readonly acknowledgedAt: string | null;
  readonly explanation: string | null;
}

export interface ExpensePolicyViolationResponse {
  readonly id: number | null;
  readonly ruleCode: string;
  readonly severity: ExpenseFindingSeverity;
  readonly category: string | null;
  readonly expenseEntryId: number | null;
  readonly affectedDate: string | null;
  readonly observedAmount: number | null;
  readonly configuredAmount: number | null;
  readonly explanation: string;
  readonly suggestedCorrection: string | null;
}

export interface ExpensePolicyEvaluationResponse {
  readonly id: number | null;
  readonly claimId: number;
  readonly attemptNumber: number;
  readonly policyId: number | null;
  readonly policyVersionId: number | null;
  readonly policyRevision: number | null;
  readonly policyName: string | null;
  readonly departmentId: number | null;
  readonly departmentCode: string | null;
  readonly departmentName: string | null;
  readonly evaluatedAt: string;
  readonly claimTotal: number;
  readonly outcome: ExpensePolicyOutcome;
  readonly summary: string;
  readonly warningAcknowledgement: ExpensePolicyAcknowledgementResponse | null;
  readonly violations: readonly ExpensePolicyViolationResponse[];
}

export interface ExpensePolicyRuleResponse {
  readonly id: number;
  readonly ruleCode: string;
  readonly ruleType: string;
  readonly category: string | null;
  readonly limitScope: string | null;
  readonly configuredAmount: number;
  readonly currency: string;
  readonly enforcementLevel: ExpenseFindingSeverity;
}

export interface ExpensePolicyResponse {
  readonly id: number;
  readonly name: string;
  readonly departmentId: number | null;
  readonly departmentName: string | null;
  readonly scopeKey: string;
  readonly active: boolean;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ExpensePolicyVersionResponse {
  readonly id: number;
  readonly policyId: number;
  readonly revision: number;
  readonly status: string;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly version: number;
  readonly createdAt: string;
  readonly publishedAt: string | null;
  readonly rules: readonly ExpensePolicyRuleResponse[];
}

export interface ApplicableExpensePolicyResponse {
  readonly policy: ExpensePolicyResponse | null;
  readonly version: ExpensePolicyVersionResponse | null;
  readonly warning: boolean;
  readonly warningCode: string | null;
  readonly message: string;
}

export interface ExpenseDecisionRequest {
  readonly decision: 'APPROVE' | 'REJECT';
  readonly reason: string | null;
  readonly acknowledgeWarnings: boolean | null;
  readonly acknowledgementExplanation: string | null;
}

export interface ReimbursementCreateRequest {
  readonly amount: number;
  readonly reference: string;
  readonly reimbursementDate: string;
}

export interface ExpenseClaimResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly status: ExpenseClaimStatus;
  readonly totalAmount: number;
  readonly currency: string;
  readonly version: number;
  readonly firstSubmittedAt: string | null;
  readonly submittedAt: string | null;
  readonly approvedAt: string | null;
  readonly decisionActorId: number | null;
  readonly decisionAt: string | null;
  readonly decisionReason: string | null;
  readonly expensePolicyEvaluation: ExpensePolicyEvaluationResponse | null;
}

export interface ExpenseEntryRequest {
  readonly claimId: number;
  readonly category: ExpenseCategory;
  readonly expenseDate: string;
  readonly amount: number;
  readonly currency: 'INR';
  readonly description: string | null;
  readonly nights: number | null;
}

export interface ExpenseEntryResponse {
  readonly id: number;
  readonly claimId: number;
  readonly category: ExpenseCategory;
  readonly expenseDate: string;
  readonly amount: number;
  readonly currency: string;
  readonly description: string | null;
  readonly nights: number | null;
}

export interface ReceiptResponse {
  readonly id: number;
  readonly expenseEntryId: number;
  readonly originalName: string;
  readonly detectedMime: string;
  readonly sizeBytes: number;
  readonly createdAt: string;
}

export interface ExpenseClaimReviewResponse {
  readonly claim: ExpenseClaimResponse;
  readonly travelRequest: TravelRequestResponse;
  readonly entries: readonly ExpenseEntryResponse[];
  readonly receipts: readonly ReceiptResponse[];
  readonly reimbursement: ReimbursementResponse | null;
  readonly travelPolicyEvaluation: PolicyEvaluationResponse | null;
  readonly expensePolicyEvaluation: ExpensePolicyEvaluationResponse | null;
}
