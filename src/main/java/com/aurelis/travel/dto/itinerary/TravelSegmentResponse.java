package com.aurelis.travel.dto.itinerary;

import java.time.LocalDateTime;

public record TravelSegmentResponse(Long id, Long travelRequestId, String mode, String origin, String destination,
                                    LocalDateTime departureUtc, LocalDateTime arrivalUtc,
                                    String bookingReference) { }
