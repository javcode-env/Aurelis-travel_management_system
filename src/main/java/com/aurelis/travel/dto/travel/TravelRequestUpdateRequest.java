package com.aurelis.travel.dto.travel;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Contains editable itinerary intent only; the service must enforce pre-submission edits. */
public record TravelRequestUpdateRequest(
        @Size(max = 150) String destination, @Size(max = 1000) String purpose,
        @FutureOrPresent LocalDate startDate, LocalDate endDate, @Size(max = 64) String tripTimezone,
        @Positive @Digits(integer = 13, fraction = 2) BigDecimal estimatedBudget,
        @Pattern(regexp = DtoValidationPatterns.INR_CURRENCY) String currency,
        @Pattern(regexp = DtoValidationPatterns.TRAVEL_CLASS) String travelClass) {
    @AssertTrue(message = "endDate must be on or after startDate")
    public boolean isDateRangeValid() { return startDate == null || endDate == null || !endDate.isBefore(startDate); }
}
