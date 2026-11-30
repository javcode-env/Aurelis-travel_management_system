package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "receipt",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_receipt_expense_entry", columnNames = "expense_entry_id"),
                @UniqueConstraint(name = "uk_receipt_storage_key", columnNames = "storage_key")
        }
)
public class Receipt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "expense_entry_id", referencedColumnName = "id", nullable = false)
    private ExpenseEntry expenseEntry;

    @Column(name = "original_name", nullable = false, length = 255)
    private String originalName;

    @Column(name = "storage_key", nullable = false, length = 255)
    private String storageKey;

    @Column(name = "detected_mime", nullable = false, length = 100)
    private String detectedMime;

    @Column(name = "size_bytes", nullable = false)
    private Integer sizeBytes;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected Receipt() {
    }

    public static Receipt create(ExpenseEntry entry, String originalName, String storageKey,
                                 String detectedMime, Integer sizeBytes, LocalDateTime now) {
        Receipt receipt = new Receipt();
        receipt.expenseEntry = entry;
        receipt.originalName = originalName;
        receipt.storageKey = storageKey;
        receipt.detectedMime = detectedMime;
        receipt.sizeBytes = sizeBytes;
        receipt.createdAt = now;
        return receipt;
    }

    public Long getId() {
        return id;
    }

    public ExpenseEntry getExpenseEntry() {
        return expenseEntry;
    }

    public void setExpenseEntry(ExpenseEntry expenseEntry) {
        this.expenseEntry = expenseEntry;
    }

    public String getOriginalName() {
        return originalName;
    }

    public void setOriginalName(String originalName) {
        this.originalName = originalName;
    }

    public String getStorageKey() {
        return storageKey;
    }

    public void setStorageKey(String storageKey) {
        this.storageKey = storageKey;
    }

    public String getDetectedMime() {
        return detectedMime;
    }

    public void setDetectedMime(String detectedMime) {
        this.detectedMime = detectedMime;
    }

    public Integer getSizeBytes() {
        return sizeBytes;
    }

    public void setSizeBytes(Integer sizeBytes) {
        this.sizeBytes = sizeBytes;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
