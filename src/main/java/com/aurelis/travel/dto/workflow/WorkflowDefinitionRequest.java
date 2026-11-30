package com.aurelis.travel.dto.workflow;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public record WorkflowDefinitionRequest(@NotNull @Positive Long departmentId, Boolean active,
                                       @NotEmpty List<@Valid WorkflowStageInput> stages) {
    public record WorkflowStageInput(@NotNull @Positive Integer stepOrder,
                                     @NotBlank @Pattern(regexp = DtoValidationPatterns.WORKFLOW_STAGE) String stage) { }
}
