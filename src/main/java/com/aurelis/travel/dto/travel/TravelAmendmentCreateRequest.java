package com.aurelis.travel.dto.travel;
import jakarta.validation.Valid; import jakarta.validation.constraints.*;
public record TravelAmendmentCreateRequest(@NotBlank @Size(max=1000) String reason,@NotNull @Valid TravelAmendmentSnapshot proposedItinerary) {}
