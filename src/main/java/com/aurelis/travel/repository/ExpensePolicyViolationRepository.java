package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpensePolicyViolation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExpensePolicyViolationRepository extends JpaRepository<ExpensePolicyViolation, Long> {
    List<ExpensePolicyViolation> findByEvaluation_IdOrderById(Long evaluationId);
    long countByEvaluation_IdAndSeverity(Long evaluationId, String severity);
}
