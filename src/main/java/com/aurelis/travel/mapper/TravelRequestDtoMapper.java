package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.travel.TravelRequestResponse;
import com.aurelis.travel.dto.travel.TravelRequestSummaryResponse;
import com.aurelis.travel.entity.TravelRequest;

public final class TravelRequestDtoMapper {
    private TravelRequestDtoMapper() { }
    public static TravelRequestResponse toResponse(TravelRequest r) {
        return r == null ? null : new TravelRequestResponse(r.getId(), r.getEmployee() == null ? null : r.getEmployee().getId(),
                r.getDepartmentSnapshot() == null ? null : r.getDepartmentSnapshot().getId(), r.getDepartmentCodeSnapshot(),
                r.getDepartmentNameSnapshot(), r.getDestination(), r.getPurpose(), r.getStartDate(), r.getEndDate(), r.getTripTimezone(),
                r.getEstimatedBudget(), r.getCurrency(), r.getTravelClass(), r.getStatus(), r.getCurrentStage(), r.getSubmittedAt(),
                r.getCreatedAt(), r.getUpdatedAt());
    }
    public static TravelRequestSummaryResponse toSummary(TravelRequest r) {
        return r == null ? null : new TravelRequestSummaryResponse(r.getId(), r.getDestination(), r.getStartDate(), r.getEndDate(),
                r.getEstimatedBudget(), r.getCurrency(), r.getStatus(), r.getCurrentStage(), r.getSubmittedAt());
    }
}
