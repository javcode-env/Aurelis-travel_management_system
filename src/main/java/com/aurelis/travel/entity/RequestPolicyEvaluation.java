package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Immutable
@Table(
        name = "request_policy_evaluation",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_request_policy_evaluation_request",
                columnNames = "travel_request_id"
        )
)
public class RequestPolicyEvaluation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "travel_request_id", referencedColumnName = "id", nullable = false, unique = true)
    private TravelRequest travelRequest;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "policy_id", referencedColumnName = "id", nullable = false)
    private TravelPolicy policy;

    @Column(name = "policy_revision", nullable = false)
    private Integer policyRevision;

    @Column(name = "policy_name", nullable = false, length = 150)
    private String policyName;

    @Column(name = "budget_limit", nullable = false, precision = 15, scale = 2)
    private BigDecimal budgetLimit;

    @Column(name = "allowed_classes_csv", nullable = false, length = 100)
    private String allowedClassesCsv;

    @Column(name = "evaluated_at", nullable = false)
    private LocalDateTime evaluatedAt;

    protected RequestPolicyEvaluation() {
    }

    public RequestPolicyEvaluation(
            TravelRequest travelRequest,
            TravelPolicy policy,
            Integer policyRevision,
            String policyName,
            BigDecimal budgetLimit,
            String allowedClassesCsv,
            LocalDateTime evaluatedAt
    ) {
        this.travelRequest = travelRequest;
        this.policy = policy;
        this.policyRevision = policyRevision;
        this.policyName = policyName;
        this.budgetLimit = budgetLimit;
        this.allowedClassesCsv = allowedClassesCsv;
        this.evaluatedAt = evaluatedAt;
    }

    public Long getId() {
        return id;
    }

    public TravelRequest getTravelRequest() {
        return travelRequest;
    }

    public TravelPolicy getPolicy() {
        return policy;
    }

    public Integer getPolicyRevision() {
        return policyRevision;
    }

    public String getPolicyName() {
        return policyName;
    }

    public BigDecimal getBudgetLimit() {
        return budgetLimit;
    }

    public String getAllowedClassesCsv() {
        return allowedClassesCsv;
    }

    public LocalDateTime getEvaluatedAt() {
        return evaluatedAt;
    }
}
