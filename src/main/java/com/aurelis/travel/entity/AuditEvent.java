package com.aurelis.travel.entity;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "audit_event",
        indexes = {
                @Index(
                        name = "idx_audit_entity_timeline",
                        columnList = "entity_type, entity_id, occurred_at"
                ),
                @Index(
                        name = "idx_audit_actor_timeline",
                        columnList = "actor_id, occurred_at"
                )
        }
)
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id", referencedColumnName = "id", nullable = true)
    private AppUser actor;

    @Column(name = "event_type", nullable = false, length = 80)
    private String eventType;

    @Column(name = "entity_type", nullable = false, length = 60)
    private String entityType;

    @Column(name = "entity_id", nullable = false)
    private Long entityId;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    @Column(name = "before_status", length = 30)
    private String beforeStatus;

    @Column(name = "after_status", length = 30)
    private String afterStatus;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details_json")
    private JsonNode detailsJson;

    @Column(name = "correlation_id", length = 80)
    private String correlationId;

    protected AuditEvent() {
    }

    public static AuditEvent create(AppUser actor, String eventType, String entityType, Long entityId,
                                    LocalDateTime occurredAt, String beforeStatus, String afterStatus,
                                    JsonNode detailsJson, String correlationId) {
        AuditEvent event = new AuditEvent();
        event.actor = actor;
        event.eventType = eventType;
        event.entityType = entityType;
        event.entityId = entityId;
        event.occurredAt = occurredAt;
        event.beforeStatus = beforeStatus;
        event.afterStatus = afterStatus;
        event.detailsJson = detailsJson;
        event.correlationId = correlationId;
        return event;
    }

    public Long getId() {
        return id;
    }

    public AppUser getActor() {
        return actor;
    }

    public void setActor(AppUser actor) {
        this.actor = actor;
    }

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
    }

    public String getEntityType() {
        return entityType;
    }

    public void setEntityType(String entityType) {
        this.entityType = entityType;
    }

    public Long getEntityId() {
        return entityId;
    }

    public void setEntityId(Long entityId) {
        this.entityId = entityId;
    }

    public LocalDateTime getOccurredAt() {
        return occurredAt;
    }

    public void setOccurredAt(LocalDateTime occurredAt) {
        this.occurredAt = occurredAt;
    }

    public String getBeforeStatus() {
        return beforeStatus;
    }

    public void setBeforeStatus(String beforeStatus) {
        this.beforeStatus = beforeStatus;
    }

    public String getAfterStatus() {
        return afterStatus;
    }

    public void setAfterStatus(String afterStatus) {
        this.afterStatus = afterStatus;
    }

    public JsonNode getDetailsJson() {
        return detailsJson;
    }

    public void setDetailsJson(JsonNode detailsJson) {
        this.detailsJson = detailsJson;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public void setCorrelationId(String correlationId) {
        this.correlationId = correlationId;
    }
}
