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

import java.time.LocalDateTime;

@Entity
@Table(
        name = "stay",
        indexes = @Index(
                name = "idx_stay_request_checkin",
                columnList = "travel_request_id, checkin_utc, id"
        )
)
public class Stay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "travel_request_id", referencedColumnName = "id", nullable = false)
    private TravelRequest travelRequest;

    @Column(name = "property_name", nullable = false, length = 150)
    private String propertyName;

    @Column(name = "address", nullable = false, length = 500)
    private String address;

    @Column(name = "checkin_utc", nullable = false)
    private LocalDateTime checkinUtc;

    @Column(name = "checkout_utc", nullable = false)
    private LocalDateTime checkoutUtc;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected Stay() {
    }

    public static Stay create(TravelRequest request, String propertyName, String address,
                              LocalDateTime checkinUtc, LocalDateTime checkoutUtc, LocalDateTime now) {
        Stay stay = new Stay();
        stay.travelRequest = request;
        stay.propertyName = propertyName;
        stay.address = address;
        stay.checkinUtc = checkinUtc;
        stay.checkoutUtc = checkoutUtc;
        stay.version = 0L;
        stay.createdAt = now;
        stay.updatedAt = now;
        return stay;
    }

    public Long getId() {
        return id;
    }

    public TravelRequest getTravelRequest() {
        return travelRequest;
    }

    public void setTravelRequest(TravelRequest travelRequest) {
        this.travelRequest = travelRequest;
    }

    public String getPropertyName() {
        return propertyName;
    }

    public void setPropertyName(String propertyName) {
        this.propertyName = propertyName;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public LocalDateTime getCheckinUtc() {
        return checkinUtc;
    }

    public void setCheckinUtc(LocalDateTime checkinUtc) {
        this.checkinUtc = checkinUtc;
    }

    public LocalDateTime getCheckoutUtc() {
        return checkoutUtc;
    }

    public void setCheckoutUtc(LocalDateTime checkoutUtc) {
        this.checkoutUtc = checkoutUtc;
    }

    public Long getVersion() {
        return version;
    }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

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
