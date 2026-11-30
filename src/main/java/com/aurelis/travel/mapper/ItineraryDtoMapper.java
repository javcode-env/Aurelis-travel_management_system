package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.itinerary.StayResponse;
import com.aurelis.travel.dto.itinerary.TravelSegmentResponse;
import com.aurelis.travel.entity.Stay;
import com.aurelis.travel.entity.TravelSegment;

public final class ItineraryDtoMapper {
    private ItineraryDtoMapper() { }
    public static TravelSegmentResponse toResponse(TravelSegment s) {
        return s == null ? null : new TravelSegmentResponse(s.getId(), s.getTravelRequest() == null ? null : s.getTravelRequest().getId(),
                s.getMode() == null ? null : s.getMode().name(), s.getOrigin(), s.getDestination(), s.getDepartureUtc(), s.getArrivalUtc(), s.getBookingReference());
    }
    public static StayResponse toResponse(Stay s) {
        return s == null ? null : new StayResponse(s.getId(), s.getTravelRequest() == null ? null : s.getTravelRequest().getId(),
                s.getPropertyName(), s.getAddress(), s.getCheckinUtc(), s.getCheckoutUtc());
    }
}
