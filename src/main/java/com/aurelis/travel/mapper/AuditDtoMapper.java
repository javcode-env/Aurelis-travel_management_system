package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.audit.AuditEventResponse;
import com.aurelis.travel.entity.AuditEvent;

public final class AuditDtoMapper {
    private AuditDtoMapper() { }
    public static AuditEventResponse toResponse(AuditEvent event) {
        return event == null ? null : new AuditEventResponse(event.getId(), event.getActor() == null ? null : event.getActor().getId(),
                event.getEventType(), event.getEntityType(), event.getEntityId(), event.getOccurredAt(), event.getBeforeStatus(),
                event.getAfterStatus(), event.getCorrelationId());
    }
}
