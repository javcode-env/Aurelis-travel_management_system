package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "expense_policy", uniqueConstraints = @UniqueConstraint(name = "uk_expense_policy_scope_key", columnNames = "scope_key"))
public class ExpensePolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @Column(nullable = false, length = 150) private String name;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "department_id") private Department department;
    @Column(name = "scope_key", nullable = false, length = 40) private String scopeKey;
    @Column(nullable = false) private Boolean active = false;
    @Version @Column(nullable = false) private Long version = 0L;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt;
    @Column(name = "updated_at", nullable = false) private LocalDateTime updatedAt;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "created_by", nullable = false) private AppUser createdBy;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "updated_by", nullable = false) private AppUser updatedBy;

    protected ExpensePolicy() { }
    public static ExpensePolicy create(String name, Department department, String scopeKey, AppUser actor, LocalDateTime now) {
        ExpensePolicy policy = new ExpensePolicy();
        policy.name = name; policy.department = department; policy.scopeKey = scopeKey; policy.active = false;
        policy.version = 0L; policy.createdAt = now; policy.updatedAt = now; policy.createdBy = actor; policy.updatedBy = actor;
        return policy;
    }
    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Department getDepartment() { return department; }
    public String getScopeKey() { return scopeKey; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public Long getVersion() { return version; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    public AppUser getCreatedBy() { return createdBy; }
    public AppUser getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(AppUser updatedBy) { this.updatedBy = updatedBy; }
}
