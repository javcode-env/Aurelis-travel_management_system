package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class TravelPolicyAllowedClassId implements Serializable {

    @Column(name = "policy_id", nullable = false)
    private Long policyId;

    @Enumerated(EnumType.STRING)
    @Column(name = "travel_class", nullable = false, length = 30)
    private TravelClass travelClass;

    protected TravelPolicyAllowedClassId() {
    }

    public TravelPolicyAllowedClassId(Long policyId, TravelClass travelClass) {
        this.policyId = policyId;
        this.travelClass = travelClass;
    }

    public Long getPolicyId() {
        return policyId;
    }

    public void setPolicyId(Long policyId) {
        this.policyId = policyId;
    }

    public TravelClass getTravelClass() {
        return travelClass;
    }

    public void setTravelClass(TravelClass travelClass) {
        this.travelClass = travelClass;
    }

    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof TravelPolicyAllowedClassId that)) {
            return false;
        }
        return Objects.equals(policyId, that.policyId)
                && travelClass == that.travelClass;
    }

    @Override
    public int hashCode() {
        return Objects.hash(policyId, travelClass);
    }
}
