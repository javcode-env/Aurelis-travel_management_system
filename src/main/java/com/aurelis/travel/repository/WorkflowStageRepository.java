package com.aurelis.travel.repository;

import com.aurelis.travel.entity.WorkflowStage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowStageRepository extends JpaRepository<WorkflowStage, Long> {

    Page<WorkflowStage> findByWorkflowDefinition_IdOrderByStepOrderAsc(Long workflowDefinitionId, Pageable pageable);
}
