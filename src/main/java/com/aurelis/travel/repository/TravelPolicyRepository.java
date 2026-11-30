package com.aurelis.travel.repository;

import com.aurelis.travel.entity.TravelPolicy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TravelPolicyRepository extends JpaRepository<TravelPolicy, Long> {

    Page<TravelPolicy> findByDepartment_IdAndActive(Long departmentId, Boolean active, Pageable pageable);

    Page<TravelPolicy> findByDepartmentIsNullAndActive(Boolean active, Pageable pageable);
}
