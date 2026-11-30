package com.aurelis.travel.dto.expensepolicy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import java.time.LocalDate;
import java.util.List;

public record ExpensePolicyVersionUpdateRequest(LocalDate effectiveFrom, LocalDate effectiveTo,
                                                List<@Valid ExpensePolicyRuleRequest> rules) {
    @AssertTrue(message = "effectiveTo must be on or after effectiveFrom")
    public boolean validRange() { return effectiveFrom == null || effectiveTo == null || !effectiveTo.isBefore(effectiveFrom); }
}
