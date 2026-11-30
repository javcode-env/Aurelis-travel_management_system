package com.aurelis.travel.dto.travel;
import java.time.LocalDateTime;
public record TravelItineraryVersionResponse(Long id,Long travelRequestId,Integer revision,Long amendmentId,TravelAmendmentSnapshot snapshot,Long createdById,LocalDateTime createdAt) {}
