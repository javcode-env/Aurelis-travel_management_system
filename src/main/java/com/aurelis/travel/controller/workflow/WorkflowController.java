package com.aurelis.travel.controller.workflow;

import com.aurelis.travel.dto.workflow.WorkflowDefinitionRequest;
import com.aurelis.travel.dto.workflow.WorkflowDefinitionResponse;
import com.aurelis.travel.service.workflow.WorkflowConfigurationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workflows")
@Tag(name = "Workflows")
@SecurityRequirement(name = "bearerAuth")
public class WorkflowController {
    private final WorkflowConfigurationService workflows;
    public WorkflowController(WorkflowConfigurationService workflows) { this.workflows = workflows; }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create or replace a department's workflow configuration (ADMIN only)")
    public ResponseEntity<WorkflowDefinitionResponse> configure(@Valid @RequestBody WorkflowDefinitionRequest request) {
        return ResponseEntity.status(HttpStatus.OK).body(workflows.createOrReplace(request));
    }

    @GetMapping("/{departmentId}")
    @Operation(summary = "Get the workflow configuration for a department")
    public ResponseEntity<WorkflowDefinitionResponse> get(@PathVariable Long departmentId,
                                                          @RequestParam(defaultValue = "false") boolean activeOnly) {
        return ResponseEntity.ok(workflows.getForDepartment(departmentId, activeOnly));
    }
}
