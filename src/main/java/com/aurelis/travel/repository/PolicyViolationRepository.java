package com.aurelis.travel.repository;

import com.aurelis.travel.entity.PolicyViolation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PolicyViolationRepository extends JpaRepository<PolicyViolation, Long> {

    Page<PolicyViolation> findByEvaluation_Id(Long evaluationId, Pageable pageable);
}
