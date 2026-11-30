package com.aurelis.travel.dto.expensepolicy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;

public record ExpensePolicyVersionCreateRequest(
        @NotNull LocalDate effectiveFrom,
        LocalDate effectiveTo,
        @NotEmpty List<@Valid ExpensePolicyRuleRequest> rules
) {
    @AssertTrue(message = "effectiveTo must be on or after effectiveFrom")
    public boolean validRange() { return effectiveFrom == null || effectiveTo == null || !effectiveTo.isBefore(effectiveFrom); }
}
