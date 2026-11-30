package com.aurelis.travel.dto.expensepolicy;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ExpensePolicyVersionResponse(Long id, Long policyId, Integer revision, String status,
                                           LocalDate effectiveFrom, LocalDate effectiveTo, Long version,
                                           LocalDateTime createdAt, LocalDateTime publishedAt,
                                           List<ExpensePolicyRuleResponse> rules) {
    public ExpensePolicyVersionResponse { rules = List.copyOf(rules); }
}
