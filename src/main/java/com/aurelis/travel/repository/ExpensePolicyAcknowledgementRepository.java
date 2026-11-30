package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpensePolicyAcknowledgement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ExpensePolicyAcknowledgementRepository extends JpaRepository<ExpensePolicyAcknowledgement, Long> {
    Optional<ExpensePolicyAcknowledgement> findByEvaluation_Id(Long evaluationId);
}
