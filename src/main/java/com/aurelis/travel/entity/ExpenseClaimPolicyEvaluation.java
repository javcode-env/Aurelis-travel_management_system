package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "expense_claim_policy_evaluation", uniqueConstraints = @UniqueConstraint(name = "uk_expense_claim_policy_attempt", columnNames = {"claim_id", "attempt_number"}))
public class ExpenseClaimPolicyEvaluation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "claim_id", nullable = false) private ExpenseClaim claim;
    @Column(name = "attempt_number", nullable = false) private Integer attemptNumber;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "policy_version_id") private ExpensePolicyVersion policyVersion;
    @Column(name = "policy_revision") private Integer policyRevision;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "department_snapshot_id") private Department departmentSnapshot;
    @Column(name = "department_code_snapshot", length = 30) private String departmentCodeSnapshot;
    @Column(name = "department_name_snapshot", length = 150) private String departmentNameSnapshot;
    @Column(name = "evaluated_at", nullable = false) private LocalDateTime evaluatedAt;
    @Column(name = "claim_total", nullable = false, precision = 15, scale = 2) private BigDecimal claimTotal;
    @Column(nullable = false, length = 10) private String outcome;
    @Column(nullable = false, length = 1000) private String summary;

    protected ExpenseClaimPolicyEvaluation() { }
    public static ExpenseClaimPolicyEvaluation create(ExpenseClaim claim, int attempt, ExpensePolicyVersion version,
                                                      Department department, String departmentCode, String departmentName,
                                                      LocalDateTime at, BigDecimal total, String outcome, String summary) {
        ExpenseClaimPolicyEvaluation e = new ExpenseClaimPolicyEvaluation();
        e.claim = claim; e.attemptNumber = attempt; e.policyVersion = version;
        e.policyRevision = version == null ? null : version.getRevision(); e.departmentSnapshot = department;
        e.departmentCodeSnapshot = departmentCode; e.departmentNameSnapshot = departmentName;
        e.evaluatedAt = at; e.claimTotal = total; e.outcome = outcome; e.summary = summary;
        return e;
    }
    public Long getId() { return id; }
    public ExpenseClaim getClaim() { return claim; }
    public Integer getAttemptNumber() { return attemptNumber; }
    public ExpensePolicyVersion getPolicyVersion() { return policyVersion; }
    public Integer getPolicyRevision() { return policyRevision; }
    public Department getDepartmentSnapshot() { return departmentSnapshot; }
    public String getDepartmentCodeSnapshot() { return departmentCodeSnapshot; }
    public String getDepartmentNameSnapshot() { return departmentNameSnapshot; }
    public LocalDateTime getEvaluatedAt() { return evaluatedAt; }
    public BigDecimal getClaimTotal() { return claimTotal; }
    public String getOutcome() { return outcome; }
    public String getSummary() { return summary; }
}
