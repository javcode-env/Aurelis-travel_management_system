package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "expense_policy_violation", indexes = @Index(name = "idx_expense_policy_violation_evaluation", columnList = "evaluation_id, severity, id"))
public class ExpensePolicyViolation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "evaluation_id", nullable = false) private ExpenseClaimPolicyEvaluation evaluation;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "expense_entry_id") private ExpenseEntry expenseEntry;
    @Column(name = "rule_code", nullable = false, length = 40) private String ruleCode;
    @Column(nullable = false, length = 10) private String severity;
    @Column(length = 20) private String category;
    @Column(name = "affected_date") private LocalDate affectedDate;
    @Column(name = "observed_amount", precision = 15, scale = 2) private BigDecimal observedAmount;
    @Column(name = "configured_amount", precision = 15, scale = 2) private BigDecimal configuredAmount;
    @Column(nullable = false, length = 500) private String explanation;
    @Column(name = "suggested_correction", nullable = false, length = 500) private String suggestedCorrection;

    protected ExpensePolicyViolation() { }
    public static ExpensePolicyViolation create(ExpenseClaimPolicyEvaluation evaluation, ExpenseEntry entry, String code,
                                                 String severity, String category, LocalDate date, BigDecimal observed,
                                                 BigDecimal configured, String explanation, String correction) {
        ExpensePolicyViolation v = new ExpensePolicyViolation();
        v.evaluation = evaluation; v.expenseEntry = entry; v.ruleCode = code; v.severity = severity;
        v.category = category; v.affectedDate = date; v.observedAmount = observed; v.configuredAmount = configured;
        v.explanation = explanation; v.suggestedCorrection = correction;
        return v;
    }
    public Long getId() { return id; }
    public ExpenseClaimPolicyEvaluation getEvaluation() { return evaluation; }
    public ExpenseEntry getExpenseEntry() { return expenseEntry; }
    public String getRuleCode() { return ruleCode; }
    public String getSeverity() { return severity; }
    public String getCategory() { return category; }
    public LocalDate getAffectedDate() { return affectedDate; }
    public BigDecimal getObservedAmount() { return observedAmount; }
    public BigDecimal getConfiguredAmount() { return configuredAmount; }
    public String getExplanation() { return explanation; }
    public String getSuggestedCorrection() { return suggestedCorrection; }
}
