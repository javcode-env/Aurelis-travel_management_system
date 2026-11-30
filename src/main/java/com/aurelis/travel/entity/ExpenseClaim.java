package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "expense_claim",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_expense_claim_request",
                columnNames = "travel_request_id"
        ),
        indexes = {
                @Index(name = "idx_claim_status_submitted", columnList = "status, submitted_at, id"),
                @Index(name = "idx_claim_approved", columnList = "approved_at, id")
        }
)
public class ExpenseClaim {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "travel_request_id", referencedColumnName = "id", nullable = false)
    private TravelRequest travelRequest;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount = BigDecimal.ZERO.setScale(2);

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "first_submitted_at")
    private LocalDateTime firstSubmittedAt;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decision_actor_id", referencedColumnName = "id", nullable = true)
    private AppUser decisionActor;

    @Column(name = "decision_at")
    private LocalDateTime decisionAt;

    @Column(name = "decision_reason", length = 1000)
    private String decisionReason;

    protected ExpenseClaim() {
    }

    public static ExpenseClaim create(TravelRequest request, String status) {
        ExpenseClaim claim = new ExpenseClaim();
        claim.travelRequest = request;
        claim.status = status;
        claim.totalAmount = BigDecimal.ZERO.setScale(2);
        claim.currency = "INR";
        claim.version = 0L;
        return claim;
    }

    public Long getId() {
        return id;
    }

    public TravelRequest getTravelRequest() {
        return travelRequest;
    }

    public void setTravelRequest(TravelRequest travelRequest) {
        this.travelRequest = travelRequest;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public Long getVersion() {
        return version;
    }

    public LocalDateTime getFirstSubmittedAt() {
        return firstSubmittedAt;
    }

    public void setFirstSubmittedAt(LocalDateTime firstSubmittedAt) {
        this.firstSubmittedAt = firstSubmittedAt;
    }

    public LocalDateTime getSubmittedAt() {
        return submittedAt;
    }

    public void setSubmittedAt(LocalDateTime submittedAt) {
        this.submittedAt = submittedAt;
    }

    public LocalDateTime getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(LocalDateTime approvedAt) {
        this.approvedAt = approvedAt;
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

    public String getDecisionReason() {
        return decisionReason;
    }

    public void setDecisionReason(String decisionReason) {
        this.decisionReason = decisionReason;
    }
}
