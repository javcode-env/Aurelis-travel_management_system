package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.workflow.ApprovalStepResponse;
import com.aurelis.travel.dto.workflow.WorkflowDefinitionResponse;
import com.aurelis.travel.dto.workflow.WorkflowStageResponse;
import com.aurelis.travel.entity.ApprovalStep;
import com.aurelis.travel.entity.WorkflowDefinition;
import com.aurelis.travel.entity.WorkflowStage;
import java.util.List;

public final class WorkflowDtoMapper {
    private WorkflowDtoMapper() { }
    public static WorkflowStageResponse toResponse(WorkflowStage s) {
        return s == null ? null : new WorkflowStageResponse(s.getId(), s.getStepOrder(), s.getStage());
    }
    public static WorkflowDefinitionResponse toResponse(WorkflowDefinition w, List<WorkflowStageResponse> stages) {
        return w == null ? null : new WorkflowDefinitionResponse(w.getId(), w.getDepartment() == null ? null : w.getDepartment().getId(),
                w.getActive(), w.getVersion(), w.getUpdatedAt(), stages == null ? List.of() : List.copyOf(stages));
    }
    public static ApprovalStepResponse toResponse(ApprovalStep a) {
        return a == null ? null : new ApprovalStepResponse(a.getId(), a.getTravelRequest() == null ? null : a.getTravelRequest().getId(),
                a.getStepOrder(), a.getStage(), a.getAssignedUser() == null ? null : a.getAssignedUser().getId(),
                a.getAssignedRole() == null ? null : a.getAssignedRole().getId(), a.getStatus(), a.getVersion(),
                a.getDecisionActor() == null ? null : a.getDecisionActor().getId(), a.getDecisionAt(), a.getDecisionComment(), a.getJustification());
    }
}
