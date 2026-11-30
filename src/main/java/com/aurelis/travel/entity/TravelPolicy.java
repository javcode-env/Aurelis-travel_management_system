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
import jakarta.persistence.Version;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(
        name = "travel_policy",
        indexes = @Index(
                name = "idx_travel_policy_department_active_dates",
                columnList = "department_id, active, effective_from, effective_to"
        )
)
public class TravelPolicy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id", referencedColumnName = "id")
    private Department department;

    @Column(name = "revision", nullable = false)
    private Integer revision = 1;

    @Column(name = "active", nullable = false)
    private Boolean active = Boolean.TRUE;

    @Column(name = "budget_limit", nullable = false, precision = 15, scale = 2)
    private BigDecimal budgetLimit;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    protected TravelPolicy() {
    }

    public static TravelPolicy create(String name, Department department, Integer revision, Boolean active,
                                      BigDecimal budgetLimit, String currency, LocalDate effectiveFrom,
                                      LocalDate effectiveTo) {
        TravelPolicy policy = new TravelPolicy();
        policy.name = name;
        policy.department = department;
        policy.revision = revision == null ? 1 : revision;
        policy.active = active == null ? Boolean.TRUE : active;
        policy.budgetLimit = budgetLimit;
        policy.currency = currency == null ? "INR" : currency;
        policy.effectiveFrom = effectiveFrom;
        policy.effectiveTo = effectiveTo;
        return policy;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Department getDepartment() {
        return department;
    }

    public void setDepartment(Department department) {
        this.department = department;
    }

    public Integer getRevision() {
        return revision;
    }

    public void setRevision(Integer revision) {
        this.revision = revision;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public BigDecimal getBudgetLimit() {
        return budgetLimit;
    }

    public void setBudgetLimit(BigDecimal budgetLimit) {
        this.budgetLimit = budgetLimit;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public LocalDate getEffectiveFrom() {
        return effectiveFrom;
    }

    public void setEffectiveFrom(LocalDate effectiveFrom) {
        this.effectiveFrom = effectiveFrom;
    }

    public LocalDate getEffectiveTo() {
        return effectiveTo;
    }

    public void setEffectiveTo(LocalDate effectiveTo) {
        this.effectiveTo = effectiveTo;
    }

    public Long getVersion() {
        return version;
    }
}
