package com.aurelis.travel.dto.policy;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PolicyEvaluationResponse(Long id, Long travelRequestId, Long policyId, Integer policyRevision,
                                       String policyName, BigDecimal budgetLimit, String allowedClassesCsv,
                                       LocalDateTime evaluatedAt, List<PolicyViolationResponse> violations) { }
