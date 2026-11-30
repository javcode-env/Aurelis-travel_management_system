package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "expense_policy_rule", uniqueConstraints = @UniqueConstraint(name = "uk_expense_policy_rule_code", columnNames = {"policy_version_id", "rule_code"}))
public class ExpensePolicyRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "policy_version_id", nullable = false) private ExpensePolicyVersion policyVersion;
    @Column(name = "rule_code", nullable = false, length = 40) private String ruleCode;
    @Column(name = "rule_type", nullable = false, length = 40) private String ruleType;
    @Column(length = 20) private String category;
    @Column(name = "limit_scope", nullable = false, length = 20) private String limitScope;
    @Column(name = "configured_amount", nullable = false, precision = 15, scale = 2) private BigDecimal configuredAmount;
    @Column(nullable = false, length = 3) private String currency = "INR";
    @Column(name = "enforcement_level", nullable = false, length = 10) private String enforcementLevel;

    protected ExpensePolicyRule() { }
    public static ExpensePolicyRule create(ExpensePolicyVersion version, String code, String type, String category,
                                           String scope, BigDecimal amount, String enforcement) {
        ExpensePolicyRule rule = new ExpensePolicyRule();
        rule.policyVersion = version; rule.ruleCode = code; rule.ruleType = type; rule.category = category;
        rule.limitScope = scope; rule.configuredAmount = amount; rule.currency = "INR"; rule.enforcementLevel = enforcement;
        return rule;
    }
    public Long getId() { return id; }
    public ExpensePolicyVersion getPolicyVersion() { return policyVersion; }
    public String getRuleCode() { return ruleCode; }
    public String getRuleType() { return ruleType; }
    public String getCategory() { return category; }
    public String getLimitScope() { return limitScope; }
    public BigDecimal getConfiguredAmount() { return configuredAmount; }
    public String getCurrency() { return currency; }
    public String getEnforcementLevel() { return enforcementLevel; }
}
