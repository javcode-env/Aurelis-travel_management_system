package com.aurelis.travel.dto.itinerary;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;

public record TravelSegmentRequest(@NotBlank @Pattern(regexp = DtoValidationPatterns.TRAVEL_SEGMENT_MODE) String mode,
                                   @NotBlank @Size(max = 150) String origin,
                                   @NotBlank @Size(max = 150) String destination,
                                   @NotNull LocalDateTime departureUtc,
                                   @NotNull LocalDateTime arrivalUtc,
                                   @Size(max = 150) String bookingReference) {
    @AssertTrue(message = "arrivalUtc must be after departureUtc")
    public boolean isTimeRangeValid() { return departureUtc == null || arrivalUtc == null || arrivalUtc.isAfter(departureUtc); }
}
