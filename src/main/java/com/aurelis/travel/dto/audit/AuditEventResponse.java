package com.aurelis.travel.dto.audit;

import java.time.LocalDateTime;

/** Deliberately omits arbitrary JSON details to avoid leaking internal or sensitive data. */
public record AuditEventResponse(Long id, Long actorId, String eventType, String entityType, Long entityId,
                                 LocalDateTime occurredAt, String beforeStatus, String afterStatus,
                                 String correlationId) { }
