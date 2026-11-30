package com.aurelis.travel.entity;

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
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "approval_step",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_approval_step_order",
                columnNames = {"travel_request_id", "step_order"}
        ),
        indexes = {
                @Index(
                        name = "idx_approval_queue_user",
                        columnList = "status, assigned_user_id, step_order"
                ),
                @Index(
                        name = "idx_approval_queue_role",
                        columnList = "status, assigned_role_id, step_order"
                )
        }
)
public class ApprovalStep {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "travel_request_id", referencedColumnName = "id", nullable = false)
    private TravelRequest travelRequest;

    @Column(name = "step_order", nullable = false)
    private Integer stepOrder;

    @Column(name = "stage", nullable = false, length = 30)
    private String stage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_user_id", referencedColumnName = "id", nullable = true)
    private AppUser assignedUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_role_id", referencedColumnName = "id", nullable = true)
    private Role assignedRole;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decision_actor_id", referencedColumnName = "id", nullable = true)
    private AppUser decisionActor;

    @Column(name = "decision_at")
    private LocalDateTime decisionAt;

    @Column(name = "decision_comment", length = 1000)
    private String decisionComment;

    @Column(name = "justification", length = 1000)
    private String justification;

    protected ApprovalStep() {
    }

    public ApprovalStep(
            TravelRequest travelRequest,
            Integer stepOrder,
            String stage,
            AppUser assignedUser,
            Role assignedRole,
            String status,
            String justification
    ) {
        this.travelRequest = travelRequest;
        this.stepOrder = stepOrder;
        this.stage = stage;
        this.assignedUser = assignedUser;
        this.assignedRole = assignedRole;
        this.status = status;
        this.justification = justification;
    }

    public Long getId() {
        return id;
    }

    public TravelRequest getTravelRequest() {
        return travelRequest;
    }

    public Integer getStepOrder() {
        return stepOrder;
    }

    public String getStage() {
        return stage;
    }

    public AppUser getAssignedUser() {
        return assignedUser;
    }

    public Role getAssignedRole() {
        return assignedRole;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public void decide(String status, AppUser actor, LocalDateTime at, String comment) {
        this.status = status;
        this.decisionActor = actor;
        this.decisionAt = at;
        this.decisionComment = comment;
    }

    public Long getVersion() {
        return version;
    }

    public AppUser getDecisionActor() {
        return decisionActor;
    }

    public void setDecisionActor(AppUser decisionActor) {
        this.decisionActor = decisionActor;
    }

    public LocalDateTime getDecisionAt() {
        return decisionAt;
    }

    public void setDecisionAt(LocalDateTime decisionAt) {
        this.decisionAt = decisionAt;
    }

    public String getDecisionComment() {
        return decisionComment;
    }

    public void setDecisionComment(String decisionComment) {
        this.decisionComment = decisionComment;
    }

    public String getJustification() {
        return justification;
    }
}
