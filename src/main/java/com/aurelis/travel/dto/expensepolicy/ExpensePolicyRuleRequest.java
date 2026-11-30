package com.aurelis.travel.dto.expensepolicy;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ExpensePolicyRuleRequest(
        @NotBlank @Pattern(regexp = "[A-Z0-9_]{2,40}") String ruleCode,
        @NotBlank @Pattern(regexp = "MAX_PER_ENTRY|MAX_PER_DAY|MAX_PER_NIGHT|RECEIPT_REQUIRED_ABOVE|MAX_CLAIM") String ruleType,
        @Pattern(regexp = DtoValidationPatterns.EXPENSE_CATEGORY) String category,
        @NotBlank @Pattern(regexp = "ENTRY|DAY|NIGHT|CLAIM") String limitScope,
        @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal configuredAmount,
        @NotBlank @Pattern(regexp = DtoValidationPatterns.INR_CURRENCY) String currency,
        @NotBlank @Pattern(regexp = "BLOCK|WARNING") String enforcementLevel
) { }
