package com.aurelis.travel.repository;

import com.aurelis.travel.entity.TravelPolicyAllowedClass;
import com.aurelis.travel.entity.TravelPolicyAllowedClassId;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TravelPolicyAllowedClassRepository
        extends JpaRepository<TravelPolicyAllowedClass, TravelPolicyAllowedClassId> {

    Page<TravelPolicyAllowedClass> findById_PolicyId(Long policyId, Pageable pageable);
}
