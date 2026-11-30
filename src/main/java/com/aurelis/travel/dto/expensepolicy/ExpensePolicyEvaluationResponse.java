package com.aurelis.travel.dto.expensepolicy;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record ExpensePolicyEvaluationResponse(Long id, Long claimId, Integer attemptNumber,
                                              Long policyId, Long policyVersionId, Integer policyRevision,
                                              String policyName, Long departmentId, String departmentCode,
                                              String departmentName, LocalDateTime evaluatedAt,
                                              BigDecimal claimTotal, String outcome, String summary,
                                              ExpensePolicyAcknowledgementResponse warningAcknowledgement,
                                              List<ExpensePolicyViolationResponse> violations) {
    public ExpensePolicyEvaluationResponse { violations = List.copyOf(violations); }
}
