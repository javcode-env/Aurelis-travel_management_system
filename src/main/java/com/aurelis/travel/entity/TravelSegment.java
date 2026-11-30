package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
        name = "travel_segment",
        indexes = @Index(
                name = "idx_segment_request_departure",
                columnList = "travel_request_id, departure_utc, id"
        )
)
public class TravelSegment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "travel_request_id", referencedColumnName = "id", nullable = false)
    private TravelRequest travelRequest;

    @Enumerated(EnumType.STRING)
    @Column(name = "mode", nullable = false, length = 20)
    private Mode mode;

    @Column(name = "origin", nullable = false, length = 150)
    private String origin;

    @Column(name = "destination", nullable = false, length = 150)
    private String destination;

    @Column(name = "departure_utc", nullable = false)
    private LocalDateTime departureUtc;

    @Column(name = "arrival_utc", nullable = false)
    private LocalDateTime arrivalUtc;

    @Column(name = "booking_reference", length = 150)
    private String bookingReference;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    protected TravelSegment() {
    }

    public static TravelSegment create(TravelRequest request, Mode mode, String origin, String destination,
                                       LocalDateTime departureUtc, LocalDateTime arrivalUtc,
                                       String bookingReference, LocalDateTime now) {
        TravelSegment segment = new TravelSegment();
        segment.travelRequest = request;
        segment.mode = mode;
        segment.origin = origin;
        segment.destination = destination;
        segment.departureUtc = departureUtc;
        segment.arrivalUtc = arrivalUtc;
        segment.bookingReference = bookingReference;
        segment.version = 0L;
        segment.createdAt = now;
        segment.updatedAt = now;
        return segment;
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

    public Mode getMode() {
        return mode;
    }

    public void setMode(Mode mode) {
        this.mode = mode;
    }

    public String getOrigin() {
        return origin;
    }

    public void setOrigin(String origin) {
        this.origin = origin;
    }

    public String getDestination() {
        return destination;
    }

    public void setDestination(String destination) {
        this.destination = destination;
    }

    public LocalDateTime getDepartureUtc() {
        return departureUtc;
    }

    public void setDepartureUtc(LocalDateTime departureUtc) {
        this.departureUtc = departureUtc;
    }

    public LocalDateTime getArrivalUtc() {
        return arrivalUtc;
    }

    public void setArrivalUtc(LocalDateTime arrivalUtc) {
        this.arrivalUtc = arrivalUtc;
    }

    public String getBookingReference() {
        return bookingReference;
    }

    public void setBookingReference(String bookingReference) {
        this.bookingReference = bookingReference;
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

    public enum Mode {
        FLIGHT,
        TRAIN,
        BUS,
        CAB
    }
}
