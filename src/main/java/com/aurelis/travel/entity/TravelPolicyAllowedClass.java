package com.aurelis.travel.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;

@Entity
@Table(name = "travel_policy_allowed_class")
public class TravelPolicyAllowedClass {

    @EmbeddedId
    private TravelPolicyAllowedClassId id;

    @MapsId("policyId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "policy_id", referencedColumnName = "id", nullable = false)
    private TravelPolicy travelPolicy;

    protected TravelPolicyAllowedClass() {
    }

    public static TravelPolicyAllowedClass create(TravelPolicy policy, TravelClass travelClass) {
        TravelPolicyAllowedClass allowedClass = new TravelPolicyAllowedClass();
        allowedClass.travelPolicy = policy;
        allowedClass.id = new TravelPolicyAllowedClassId(policy == null ? null : policy.getId(), travelClass);
        return allowedClass;
    }

    public TravelPolicyAllowedClassId getId() {
        return id;
    }

    public void setId(TravelPolicyAllowedClassId id) {
        this.id = id;
    }

    public TravelPolicy getTravelPolicy() {
        return travelPolicy;
    }

    public void setTravelPolicy(TravelPolicy travelPolicy) {
        this.travelPolicy = travelPolicy;
    }

    public TravelClass getTravelClass() {
        return id == null ? null : id.getTravelClass();
    }
}
