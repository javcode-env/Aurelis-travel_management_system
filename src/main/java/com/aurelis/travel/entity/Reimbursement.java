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
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "reimbursement",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_reimbursement_claim",
                columnNames = "claim_id"
        ),
        indexes = @Index(
                name = "idx_reimbursement_date_claim",
                columnList = "reimbursement_date, claim_id"
        )
)
public class Reimbursement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "claim_id", referencedColumnName = "id", nullable = false)
    private ExpenseClaim claim;

    @Column(name = "amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(name = "reference", nullable = false, length = 150)
    private String reference;

    @Column(name = "reimbursement_date", nullable = false)
    private LocalDate reimbursementDate;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "actor_id", referencedColumnName = "id", nullable = false)
    private AppUser actor;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected Reimbursement() {
    }

    public static Reimbursement create(ExpenseClaim claim, BigDecimal amount, String reference,
                                       LocalDate reimbursementDate, AppUser actor, LocalDateTime now) {
        Reimbursement reimbursement = new Reimbursement();
        reimbursement.claim = claim;
        reimbursement.amount = amount;
        reimbursement.reference = reference;
        reimbursement.reimbursementDate = reimbursementDate;
        reimbursement.actor = actor;
        reimbursement.createdAt = now;
        return reimbursement;
    }

    public Long getId() {
        return id;
    }

    public ExpenseClaim getClaim() {
        return claim;
    }

    public void setClaim(ExpenseClaim claim) {
        this.claim = claim;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public String getReference() {
        return reference;
    }

    public void setReference(String reference) {
        this.reference = reference;
    }

    public LocalDate getReimbursementDate() {
        return reimbursementDate;
    }

    public void setReimbursementDate(LocalDate reimbursementDate) {
        this.reimbursementDate = reimbursementDate;
    }

    public AppUser getActor() {
        return actor;
    }

    public void setActor(AppUser actor) {
        this.actor = actor;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
