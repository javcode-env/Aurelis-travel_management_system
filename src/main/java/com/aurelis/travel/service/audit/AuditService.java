package com.aurelis.travel.service.audit;

import com.fasterxml.jackson.databind.JsonNode;
import com.aurelis.travel.dto.audit.AuditEventResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.AuditEvent;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.AuditDtoMapper;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.AuditEventRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AuditService {
    private final AuditEventRepository events;
    private final AppUserRepository users;
    private final ServiceSecurityContext security;

    public AuditService(AuditEventRepository events, AppUserRepository users, ServiceSecurityContext security) {
        this.events = events; this.users = users; this.security = security;
    }

    @Transactional
    public AuditEventResponse recordCurrentActor(String eventType, String entityType, Long entityId,
                                                 String beforeStatus, String afterStatus,
                                                 JsonNode details, String correlationId) {
        Long actorId = security.requireActorId();
        AppUser actor = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
        return save(actor, eventType, entityType, entityId, beforeStatus, afterStatus, details, correlationId);
    }

    @Transactional
    public AuditEventResponse recordSystem(String eventType, String entityType, Long entityId,
                                           String beforeStatus, String afterStatus, JsonNode details, String correlationId) {
        return save(null, eventType, entityType, entityId, beforeStatus, afterStatus, details, correlationId);
    }

    @Transactional(readOnly = true)
    public Page<AuditEventResponse> timeline(String entityType, Long entityId, Pageable pageable) {
        security.requireAdministrator();
        return events.findByEntityTypeAndEntityIdOrderByOccurredAtDesc(entityType, entityId, pageable).map(AuditDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<AuditEventResponse> actorTimeline(Long actorId, Pageable pageable) {
        Long currentActor = security.requireActorId();
        if (!currentActor.equals(actorId)) security.requireAdministrator();
        if (!users.existsById(actorId)) throw new ResourceNotFoundException("User", actorId);
        return events.findByActor_IdOrderByOccurredAtDesc(actorId, pageable).map(AuditDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<AuditEventResponse> financeExpenseDecisionHistory(Pageable pageable) {
        security.requireFinanceOperator();
        return events.findByEntityTypeAndEventTypeInOrderByOccurredAtDesc("expense_claim",
                List.of("EXPENSE_CLAIM_APPROVED", "EXPENSE_CLAIM_REJECTED"), pageable)
                .map(AuditDtoMapper::toResponse);
    }

    private AuditEventResponse save(AppUser actor, String eventType, String entityType, Long entityId,
                                    String beforeStatus, String afterStatus, JsonNode details, String correlationId) {
        AuditEvent event = events.save(AuditEvent.create(actor, eventType, entityType, entityId, LocalDateTime.now(),
                beforeStatus, afterStatus, details, correlationId));
        return AuditDtoMapper.toResponse(event);
    }
}
