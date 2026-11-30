package com.aurelis.travel.dto.workflow;

import java.time.LocalDateTime;
import java.util.List;

public record WorkflowDefinitionResponse(Long id, Long departmentId, Boolean active, Long version,
                                         LocalDateTime updatedAt, List<WorkflowStageResponse> stages) { }
