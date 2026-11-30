package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "expense_policy_version", uniqueConstraints = @UniqueConstraint(name = "uk_expense_policy_revision", columnNames = {"policy_id", "revision"}))
public class ExpensePolicyVersion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "policy_id", nullable = false) private ExpensePolicy policy;
    @Column(nullable = false) private Integer revision;
    @Column(nullable = false, length = 20) private String status;
    @Column(name = "effective_from", nullable = false) private LocalDate effectiveFrom;
    @Column(name = "effective_to") private LocalDate effectiveTo;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "created_by", nullable = false) private AppUser createdBy;
    @Column(name = "published_at") private LocalDateTime publishedAt;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "published_by") private AppUser publishedBy;
    @Version @Column(nullable = false) private Long version = 0L;

    protected ExpensePolicyVersion() { }
    public static ExpensePolicyVersion draft(ExpensePolicy policy, int revision, LocalDate from, LocalDate to,
                                             AppUser actor, LocalDateTime now) {
        ExpensePolicyVersion value = new ExpensePolicyVersion();
        value.policy = policy; value.revision = revision; value.status = "DRAFT"; value.effectiveFrom = from;
        value.effectiveTo = to; value.createdAt = now; value.createdBy = actor; value.version = 0L;
        return value;
    }
    public Long getId() { return id; }
    public ExpensePolicy getPolicy() { return policy; }
    public Integer getRevision() { return revision; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public void setEffectiveFrom(LocalDate effectiveFrom) { this.effectiveFrom = effectiveFrom; }
    public LocalDate getEffectiveTo() { return effectiveTo; }
    public void setEffectiveTo(LocalDate effectiveTo) { this.effectiveTo = effectiveTo; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public AppUser getCreatedBy() { return createdBy; }
    public LocalDateTime getPublishedAt() { return publishedAt; }
    public AppUser getPublishedBy() { return publishedBy; }
    public void publish(AppUser actor, LocalDateTime now) { publishedBy = actor; publishedAt = now; status = "ACTIVE"; }
    public Long getVersion() { return version; }
}
