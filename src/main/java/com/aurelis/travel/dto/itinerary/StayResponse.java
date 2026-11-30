package com.aurelis.travel.dto.itinerary;

import java.time.LocalDateTime;

public record StayResponse(Long id, Long travelRequestId, String propertyName, String address,
                           LocalDateTime checkinUtc, LocalDateTime checkoutUtc) { }
