package com.aurelis.travel.service.workflow;

import com.aurelis.travel.dto.workflow.*;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.InvalidWorkflowException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.WorkflowDtoMapper;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.WorkflowDefinitionRepository;
import com.aurelis.travel.repository.WorkflowStageRepository;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class WorkflowConfigurationService {
    private final WorkflowDefinitionRepository definitions;
    private final WorkflowStageRepository stages;
    private final DepartmentRepository departments;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final AppUserRepository users;

    public WorkflowConfigurationService(WorkflowDefinitionRepository definitions, WorkflowStageRepository stages,
                                        DepartmentRepository departments, ServiceSecurityContext security, AuditService audit,
                                        AppUserRepository users) {
        this.definitions = definitions; this.stages = stages; this.departments = departments; this.security = security; this.audit = audit; this.users = users;
    }

    @Transactional
    public WorkflowDefinitionResponse createOrReplace(WorkflowDefinitionRequest request) {
        security.requireAdministrator();
        validateStages(request.stages());
        Department department = departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        WorkflowDefinition definition = definitions.findByDepartment_Id(request.departmentId()).orElse(null);
        if (definition == null) definition = definitions.save(WorkflowDefinition.create(department, request.active(), LocalDateTime.now()));
        else {
            if (request.active() != null) definition.setActive(request.active());
            definition.setUpdatedAt(LocalDateTime.now());
            List<WorkflowStage> old = stages.findByWorkflowDefinition_IdOrderByStepOrderAsc(definition.getId(), PageRequest.of(0, 100)).getContent();
            stages.deleteAllInBatch(old);
            stages.flush();
        }
        WorkflowDefinition currentDefinition = definition;
        List<WorkflowStage> saved = request.stages().stream().map(input -> WorkflowStage.create(currentDefinition, input.stepOrder(), input.stage())).toList();
        List<WorkflowStageResponse> stageResponses = stages.saveAll(saved).stream().map(WorkflowDtoMapper::toResponse).toList();
        audit.recordCurrentActor("WORKFLOW_CONFIGURED", "workflow_definition", definition.getId(), null, null, null, null);
        return WorkflowDtoMapper.toResponse(definition, stageResponses);
    }

    @Transactional(readOnly = true)
    public WorkflowDefinitionResponse getForDepartment(Long departmentId, boolean activeOnly) {
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean admin = authentication != null && authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!admin) {
            boolean allowed = authentication != null && authentication.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_EMPLOYEE") || a.getAuthority().equals("ROLE_MANAGER"));
            if (!allowed) throw new com.aurelis.travel.exception.UnauthorizedOperationException("Workflow read is not permitted for this role");
            Long actor = security.requireActorId();
            Long ownDepartment = users.findById(actor).map(u -> u.getDepartment() == null ? null : u.getDepartment().getId()).orElse(null);
            if (!Objects.equals(ownDepartment, departmentId))
                throw new com.aurelis.travel.exception.UnauthorizedOperationException("Workflow is outside the current department scope");
        }
        WorkflowDefinition definition = definitions.findByDepartment_Id(departmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Workflow definition for department", departmentId));
        if (activeOnly && !Boolean.TRUE.equals(definition.getActive())) throw new ResourceNotFoundException("Active workflow for department", departmentId);
        List<WorkflowStageResponse> stageResponses = stages.findByWorkflowDefinition_IdOrderByStepOrderAsc(definition.getId(), PageRequest.of(0, 100))
                .map(WorkflowDtoMapper::toResponse).getContent();
        return WorkflowDtoMapper.toResponse(definition, stageResponses);
    }

    private static void validateStages(List<WorkflowDefinitionRequest.WorkflowStageInput> inputs) {
        if (inputs == null || inputs.size() != 2) throw new InvalidWorkflowException("A travel approval workflow must contain Manager and Admin stages");
        Set<String> types = new HashSet<>();
        Set<Integer> orders = new HashSet<>();
        for (var input : inputs) {
            if (!Set.of("MANAGER", "ADMIN").contains(input.stage())) throw new InvalidWorkflowException("Unsupported workflow stage: " + input.stage());
            if (!types.add(input.stage())) throw new InvalidWorkflowException("Workflow stages cannot be duplicated");
            if (!orders.add(input.stepOrder())) throw new InvalidWorkflowException("Workflow step orders cannot be duplicated");
        }
        List<Integer> sorted = orders.stream().sorted().toList();
        for (int i = 0; i < sorted.size(); i++) if (sorted.get(i) != i + 1) throw new InvalidWorkflowException("Workflow step order must be consecutive starting at 1");
        if (!"MANAGER".equals(inputs.get(0).stage()) || !"ADMIN".equals(inputs.get(1).stage()))
            throw new InvalidWorkflowException("Travel approval stages must be ordered Manager then Admin");
    }
}
