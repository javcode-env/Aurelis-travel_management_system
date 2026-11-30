package com.aurelis.travel.dto.policy;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

public record TravelPolicyCreateRequest(
        @NotBlank @Size(max = 150) String name,
        Long departmentId,
        @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal budgetLimit,
        @NotBlank @Pattern(regexp = DtoValidationPatterns.INR_CURRENCY) String currency,
        @NotNull LocalDate effectiveFrom,
        LocalDate effectiveTo,
        @NotEmpty Set<@NotBlank @Pattern(regexp = DtoValidationPatterns.TRAVEL_CLASS) String> allowedClasses) {
    @AssertTrue(message = "effectiveTo must be on or after effectiveFrom")
    public boolean isEffectiveDateRangeValid() {
        return effectiveTo == null || effectiveFrom == null || !effectiveTo.isBefore(effectiveFrom);
    }
}
