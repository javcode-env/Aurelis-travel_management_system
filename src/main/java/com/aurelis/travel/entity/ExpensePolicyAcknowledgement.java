package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "expense_policy_acknowledgement", uniqueConstraints = @UniqueConstraint(name = "uk_expense_policy_ack_evaluation", columnNames = "evaluation_id"))
public class ExpensePolicyAcknowledgement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(nullable = false) private Long id;
    @OneToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "evaluation_id", nullable = false) private ExpenseClaimPolicyEvaluation evaluation;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "claim_id", nullable = false) private ExpenseClaim claim;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "actor_id", nullable = false) private AppUser actor;
    @Column(name = "acknowledged_at", nullable = false) private LocalDateTime acknowledgedAt;
    @Column(nullable = false, length = 1000) private String explanation;
    @OneToOne(fetch = FetchType.LAZY) @JoinColumn(name = "audit_event_id") private AuditEvent auditEvent;

    protected ExpensePolicyAcknowledgement() { }
    public static ExpensePolicyAcknowledgement create(ExpenseClaimPolicyEvaluation evaluation, ExpenseClaim claim,
                                                       AppUser actor, LocalDateTime at, String explanation) {
        ExpensePolicyAcknowledgement a = new ExpensePolicyAcknowledgement();
        a.evaluation = evaluation; a.claim = claim; a.actor = actor; a.acknowledgedAt = at; a.explanation = explanation;
        return a;
    }
    public Long getId() { return id; }
    public ExpenseClaimPolicyEvaluation getEvaluation() { return evaluation; }
    public ExpenseClaim getClaim() { return claim; }
    public AppUser getActor() { return actor; }
    public LocalDateTime getAcknowledgedAt() { return acknowledgedAt; }
    public String getExplanation() { return explanation; }
    public AuditEvent getAuditEvent() { return auditEvent; }
    public void setAuditEvent(AuditEvent auditEvent) { this.auditEvent = auditEvent; }
}
