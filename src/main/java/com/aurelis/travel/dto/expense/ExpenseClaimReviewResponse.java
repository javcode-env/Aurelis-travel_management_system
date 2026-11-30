package com.aurelis.travel.dto.expense;

import com.aurelis.travel.dto.policy.PolicyEvaluationResponse;
import com.aurelis.travel.dto.travel.TravelRequestResponse;
import com.aurelis.travel.dto.expensepolicy.ExpensePolicyEvaluationResponse;

import java.util.List;

public record ExpenseClaimReviewResponse(
        ExpenseClaimResponse claim,
        TravelRequestResponse travelRequest,
        List<ExpenseEntryResponse> entries,
        List<ReceiptResponse> receipts,
        ReimbursementResponse reimbursement,
        PolicyEvaluationResponse travelPolicyEvaluation,
        ExpensePolicyEvaluationResponse expensePolicyEvaluation
) {
    public ExpenseClaimReviewResponse {
        entries = List.copyOf(entries);
        receipts = List.copyOf(receipts);
    }
}
