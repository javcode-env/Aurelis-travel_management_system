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

@Entity
@Table(
        name = "policy_violation",
        indexes = @Index(name = "idx_policy_violation_evaluation", columnList = "evaluation_id")
)
public class PolicyViolation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evaluation_id", referencedColumnName = "id", nullable = false)
    private RequestPolicyEvaluation evaluation;

    @Column(name = "rule_code", nullable = false, length = 40)
    private String ruleCode;

    @Column(name = "explanation", nullable = false, length = 500)
    private String explanation;

    @Column(name = "observed_value", nullable = false, length = 255)
    private String observedValue;

    @Column(name = "allowed_value", nullable = false, length = 255)
    private String allowedValue;

    protected PolicyViolation() {
    }

    public static PolicyViolation create(RequestPolicyEvaluation evaluation, String ruleCode, String explanation,
                                         String observedValue, String allowedValue) {
        PolicyViolation violation = new PolicyViolation();
        violation.evaluation = evaluation;
        violation.ruleCode = ruleCode;
        violation.explanation = explanation;
        violation.observedValue = observedValue;
        violation.allowedValue = allowedValue;
        return violation;
    }

    public Long getId() {
        return id;
    }

    public RequestPolicyEvaluation getEvaluation() {
        return evaluation;
    }

    public void setEvaluation(RequestPolicyEvaluation evaluation) {
        this.evaluation = evaluation;
    }

    public String getRuleCode() {
        return ruleCode;
    }

    public void setRuleCode(String ruleCode) {
        this.ruleCode = ruleCode;
    }

    public String getExplanation() {
        return explanation;
    }

    public void setExplanation(String explanation) {
        this.explanation = explanation;
    }

    public String getObservedValue() {
        return observedValue;
    }

    public void setObservedValue(String observedValue) {
        this.observedValue = observedValue;
    }

    public String getAllowedValue() {
        return allowedValue;
    }

    public void setAllowedValue(String allowedValue) {
        this.allowedValue = allowedValue;
    }
}
