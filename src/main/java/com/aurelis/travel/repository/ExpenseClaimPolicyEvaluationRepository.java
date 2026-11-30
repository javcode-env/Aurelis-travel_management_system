package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpenseClaimPolicyEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ExpenseClaimPolicyEvaluationRepository extends JpaRepository<ExpenseClaimPolicyEvaluation, Long> {
    Optional<ExpenseClaimPolicyEvaluation> findFirstByClaim_IdOrderByAttemptNumberDesc(Long claimId);
    Optional<ExpenseClaimPolicyEvaluation> findFirstByClaim_IdAndPolicyVersion_IdOrderByAttemptNumberDesc(Long claimId, Long versionId);
    int countByClaim_Id(Long claimId);
}
