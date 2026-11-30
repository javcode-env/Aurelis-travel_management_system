package com.aurelis.travel.dto.travel;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Employee and submitted snapshot fields are supplied by the service, never by the client. */
public record TravelRequestCreateRequest(
        @NotBlank @Size(max = 150) String destination,
        @NotBlank @Size(max = 1000) String purpose,
        @NotNull @FutureOrPresent LocalDate startDate,
        @NotNull LocalDate endDate,
        @NotBlank @Size(max = 64) String tripTimezone,
        @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal estimatedBudget,
        @NotBlank @Pattern(regexp = DtoValidationPatterns.INR_CURRENCY) String currency,
        @NotBlank @Pattern(regexp = DtoValidationPatterns.TRAVEL_CLASS) String travelClass) {
    @AssertTrue(message = "endDate must be on or after startDate")
    public boolean isDateRangeValid() { return startDate == null || endDate == null || !endDate.isBefore(startDate); }
}
