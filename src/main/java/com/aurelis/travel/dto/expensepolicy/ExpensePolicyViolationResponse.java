package com.aurelis.travel.dto.expensepolicy;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ExpensePolicyViolationResponse(Long id, String ruleCode, String severity, String category,
                                             Long expenseEntryId, LocalDate affectedDate,
                                             BigDecimal observedAmount, BigDecimal configuredAmount,
                                             String explanation, String suggestedCorrection) { }
