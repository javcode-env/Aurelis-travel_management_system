package com.aurelis.travel.dto.travel;
import com.aurelis.travel.dto.itinerary.*; import jakarta.validation.Valid; import jakarta.validation.constraints.*; import java.math.BigDecimal; import java.time.*; import java.util.List;
public record TravelAmendmentSnapshot(@NotBlank @Size(max=150) String destination,@NotBlank @Size(max=1000) String purpose,
 @NotNull LocalDate startDate,@NotNull LocalDate endDate,@NotBlank @Size(max=64) String tripTimezone,
 @NotNull @Positive @Digits(integer=13,fraction=2) BigDecimal estimatedBudget,@NotBlank @Pattern(regexp="INR") String currency,
 @NotBlank @Pattern(regexp="ECONOMY|PREMIUM_ECONOMY|BUSINESS|FIRST") String travelClass,
 @NotNull List<@Valid TravelSegmentRequest> segments,@NotNull List<@Valid StayRequest> stays) {
 @AssertTrue(message="endDate must be on or after startDate") public boolean validDates(){return startDate==null||endDate==null||!endDate.isBefore(startDate);}
}
