package com.aurelis.travel.dto.travel;
import jakarta.validation.constraints.*;
public record TravelAmendmentDecisionRequest(@NotBlank @Pattern(regexp="APPROVE|REJECT") String decision,@Size(max=1000) String reason) {}
