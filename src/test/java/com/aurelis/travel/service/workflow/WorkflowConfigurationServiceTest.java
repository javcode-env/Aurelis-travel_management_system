package com.aurelis.travel.service.workflow;

import com.aurelis.travel.dto.workflow.WorkflowDefinitionRequest;
import com.aurelis.travel.entity.Department;
import com.aurelis.travel.exception.InvalidWorkflowException;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.WorkflowDefinitionRepository;
import com.aurelis.travel.repository.WorkflowStageRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class WorkflowConfigurationServiceTest {
    @Test
    void rejectsDuplicateStageTypesBeforePersistence() {
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        WorkflowConfigurationService service = new WorkflowConfigurationService(mock(WorkflowDefinitionRepository.class),
                mock(WorkflowStageRepository.class), mock(DepartmentRepository.class), security, mock(AuditService.class), mock(com.aurelis.travel.repository.AppUserRepository.class));
        var request = new WorkflowDefinitionRequest(1L, true, List.of(
                new WorkflowDefinitionRequest.WorkflowStageInput(1, "MANAGER"),
                new WorkflowDefinitionRequest.WorkflowStageInput(2, "MANAGER")));
        assertThrows(InvalidWorkflowException.class, () -> service.createOrReplace(request));
    }

    @Test
    void rejectsNonconsecutiveStageOrder() {
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        WorkflowConfigurationService service = new WorkflowConfigurationService(mock(WorkflowDefinitionRepository.class),
                mock(WorkflowStageRepository.class), mock(DepartmentRepository.class), security, mock(AuditService.class), mock(com.aurelis.travel.repository.AppUserRepository.class));
        var request = new WorkflowDefinitionRequest(1L, true, List.of(
                new WorkflowDefinitionRequest.WorkflowStageInput(2, "MANAGER")));
        assertThrows(InvalidWorkflowException.class, () -> service.createOrReplace(request));
    }
}
