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
import java.time.LocalDateTime;

@Entity
@Table(
        name = "travel_request",
        indexes = {
                @Index(
                        name = "idx_request_employee_status_created",
                        columnList = "employee_id, status, created_at, id"
                ),
                @Index(name = "idx_request_status_stage", columnList = "status, current_stage"),
                @Index(
                        name = "idx_request_department_start",
                        columnList = "department_snapshot_id, start_date, id"
                ),
                @Index(
                        name = "idx_request_employee_start",
                        columnList = "employee_id, start_date, id"
                )
        }
)
public class TravelRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", referencedColumnName = "id", nullable = false)
    private AppUser employee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_snapshot_id", referencedColumnName = "id")
    private Department departmentSnapshot;

    @Column(name = "department_code_snapshot", length = 30)
    private String departmentCodeSnapshot;

    @Column(name = "department_name_snapshot", length = 150)
    private String departmentNameSnapshot;

    @Column(name = "destination", length = 150)
    private String destination;

    @Column(name = "purpose", length = 1000)
    private String purpose;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "trip_timezone", nullable = false, length = 64)
    private String tripTimezone = "Asia/Kolkata";

    @Column(name = "estimated_budget", precision = 15, scale = 2)
    private BigDecimal estimatedBudget;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "INR";

    @Column(name = "travel_class", length = 30)
    private String travelClass;

    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "current_stage", length = 30)
    private String currentStage;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected TravelRequest() {
    }

    public static TravelRequest draft(AppUser employee, LocalDateTime now) {
        TravelRequest request = new TravelRequest();
        request.employee = employee;
        request.status = "DRAFT";
        request.tripTimezone = "Asia/Kolkata";
        request.currency = "INR";
        request.version = 0L;
        request.createdAt = now;
        request.updatedAt = now;
        return request;
    }

    public Long getId() {
        return id;
    }

    public AppUser getEmployee() {
        return employee;
    }

    public void setEmployee(AppUser employee) {
        this.employee = employee;
    }

    public Department getDepartmentSnapshot() {
        return departmentSnapshot;
    }

    public void setDepartmentSnapshot(Department departmentSnapshot) {
        this.departmentSnapshot = departmentSnapshot;
    }

    public String getDepartmentCodeSnapshot() {
        return departmentCodeSnapshot;
    }

    public void setDepartmentCodeSnapshot(String departmentCodeSnapshot) {
        this.departmentCodeSnapshot = departmentCodeSnapshot;
    }

    public String getDepartmentNameSnapshot() {
        return departmentNameSnapshot;
    }

    public void setDepartmentNameSnapshot(String departmentNameSnapshot) {
        this.departmentNameSnapshot = departmentNameSnapshot;
    }

    public String getDestination() {
        return destination;
    }

    public void setDestination(String destination) {
        this.destination = destination;
    }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDate endDate) {
        this.endDate = endDate;
    }

    public String getTripTimezone() {
        return tripTimezone;
    }

    public void setTripTimezone(String tripTimezone) {
        this.tripTimezone = tripTimezone;
    }

    public BigDecimal getEstimatedBudget() {
        return estimatedBudget;
    }

    public void setEstimatedBudget(BigDecimal estimatedBudget) {
        this.estimatedBudget = estimatedBudget;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getTravelClass() {
        return travelClass;
    }

    public void setTravelClass(String travelClass) {
        this.travelClass = travelClass;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getCurrentStage() {
        return currentStage;
    }

    public void setCurrentStage(String currentStage) {
        this.currentStage = currentStage;
    }

    public LocalDateTime getSubmittedAt() {
        return submittedAt;
    }

    public void setSubmittedAt(LocalDateTime submittedAt) {
        this.submittedAt = submittedAt;
    }

    public Long getVersion() {
        return version;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
