package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ApprovalStep;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApprovalStepRepository extends JpaRepository<ApprovalStep, Long> {

    Page<ApprovalStep> findByTravelRequest_IdOrderByStepOrderAsc(Long travelRequestId, Pageable pageable);

    Page<ApprovalStep> findByStatus(String status, Pageable pageable);

    Page<ApprovalStep> findByAssignedUser_IdAndStatus(Long assignedUserId, String status, Pageable pageable);

    Page<ApprovalStep> findByAssignedRole_IdAndStatus(Long assignedRoleId, String status, Pageable pageable);

    Page<ApprovalStep> findByStageAndStatusOrderByDecisionAtDesc(String stage, String status, Pageable pageable);

    Page<ApprovalStep> findByDecisionActor_IdAndStageOrderByDecisionAtDesc(Long actorId, String stage, Pageable pageable);

    java.util.List<ApprovalStep> findByTravelRequest_IdOrderByStepOrderAsc(Long travelRequestId);

    java.util.Optional<ApprovalStep> findByTravelRequest_IdAndStage(Long travelRequestId, String stage);
}
