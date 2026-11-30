package com.aurelis.travel.dto.expense;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.AssertTrue;

public record ExpenseDecisionRequest(
        @NotBlank @Pattern(regexp = "APPROVE|REJECT") String decision,
        @Size(max = 1000) String reason,
        Boolean acknowledgeWarnings,
        @Size(max = 1000) String acknowledgementExplanation
) {
    public ExpenseDecisionRequest(String decision, String reason) {
        this(decision, reason, false, null);
    }
    @AssertTrue(message = "Warning acknowledgement requires a nonblank explanation")
    public boolean validAcknowledgement() {
        return !Boolean.TRUE.equals(acknowledgeWarnings)
                || (acknowledgementExplanation != null && !acknowledgementExplanation.isBlank());
    }
}
