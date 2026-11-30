package com.aurelis.travel.repository;

import com.aurelis.travel.entity.RequestPolicyEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RequestPolicyEvaluationRepository extends JpaRepository<RequestPolicyEvaluation, Long> {

    Optional<RequestPolicyEvaluation> findByTravelRequest_Id(Long travelRequestId);
}
