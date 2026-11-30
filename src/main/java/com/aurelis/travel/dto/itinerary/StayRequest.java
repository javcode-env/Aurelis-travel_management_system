package com.aurelis.travel.dto.itinerary;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record StayRequest(@NotBlank @Size(max = 150) String propertyName,
                          @NotBlank @Size(max = 500) String address,
                          @NotNull LocalDateTime checkinUtc,
                          @NotNull LocalDateTime checkoutUtc) {
    @AssertTrue(message = "checkoutUtc must be after checkinUtc")
    public boolean isTimeRangeValid() { return checkinUtc == null || checkoutUtc == null || checkoutUtc.isAfter(checkinUtc); }
}
