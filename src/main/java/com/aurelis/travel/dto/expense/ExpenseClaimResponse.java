package com.aurelis.travel.dto.expense;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.aurelis.travel.dto.expensepolicy.ExpensePolicyEvaluationResponse;

public record ExpenseClaimResponse(Long id, Long travelRequestId, String status, BigDecimal totalAmount,
                                  String currency, Long version, LocalDateTime firstSubmittedAt,
                                  LocalDateTime submittedAt, LocalDateTime approvedAt,
                                  Long decisionActorId, LocalDateTime decisionAt, String decisionReason,
                                  ExpensePolicyEvaluationResponse expensePolicyEvaluation) {
    public ExpenseClaimResponse(Long id, Long travelRequestId, String status, BigDecimal totalAmount,
                                String currency, Long version, LocalDateTime firstSubmittedAt,
                                LocalDateTime submittedAt, LocalDateTime approvedAt, Long decisionActorId,
                                LocalDateTime decisionAt, String decisionReason) {
        this(id, travelRequestId, status, totalAmount, currency, version, firstSubmittedAt, submittedAt,
                approvedAt, decisionActorId, decisionAt, decisionReason, null);
    }
}
