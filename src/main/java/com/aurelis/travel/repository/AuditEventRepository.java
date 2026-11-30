package com.aurelis.travel.repository;

import com.aurelis.travel.entity.AuditEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditEventRepository extends JpaRepository<AuditEvent, Long> {

    boolean existsByEventTypeAndEntityType(String eventType, String entityType);

    Page<AuditEvent> findByEntityTypeAndEntityIdOrderByOccurredAtDesc(
            String entityType,
            Long entityId,
            Pageable pageable
    );

    Page<AuditEvent> findByActor_IdOrderByOccurredAtDesc(Long actorId, Pageable pageable);

    Page<AuditEvent> findByEntityTypeAndEventTypeInOrderByOccurredAtDesc(String entityType, java.util.Collection<String> eventTypes, Pageable pageable);
}
