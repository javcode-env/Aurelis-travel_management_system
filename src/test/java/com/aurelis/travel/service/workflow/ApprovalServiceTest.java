package com.aurelis.travel.service.workflow;

import com.aurelis.travel.dto.workflow.ApprovalDecisionRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.ApprovalStep;
import com.aurelis.travel.entity.TravelRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ApprovalServiceTest {
    private ApprovalStepRepository approvals;
    private TravelRequestRepository requests;
    private AppUserRepository users;
    private ServiceSecurityContext security;
    private AuditService audit;
    private ApprovalService service;

    @BeforeEach void setUp() {
        approvals = mock(ApprovalStepRepository.class); requests = mock(TravelRequestRepository.class);
        users = mock(AppUserRepository.class); security = mock(ServiceSecurityContext.class); audit = mock(AuditService.class);
        service = new ApprovalService(approvals, requests, users, mock(RoleRepository.class), security, audit,
                mock(RequestPolicyEvaluationRepository.class), mock(PolicyViolationRepository.class));
    }

    @Test void managerRecommendationMovesRequestToAdminAndAudits() {
        var f = setupRequest("SUBMITTED", "MANAGER", "PENDING", 7L, 9L);
        when(f.request().getEmployee().getId()).thenReturn(4L);
        service.managerDecision(10L, new ApprovalDecisionRequest("APPROVE", "Looks good"));
        verify(f.request()).setStatus("PENDING_ADMIN_APPROVAL");
        verify(f.request()).setCurrentStage("ADMIN");
        verify(f.step()).decide(eq("APPROVED"), any(), any(), eq("Looks good"));
        verify(audit).recordCurrentActor(eq("TRAVEL_REQUEST_MANAGER_APPROVED"), eq("travel_request"), eq(10L),
                eq("SUBMITTED"), eq("PENDING_ADMIN_APPROVAL"), any(), isNull());
    }

    @Test void managerDeclineRequiresReasonAndTerminates() {
        var f = setupRequest("SUBMITTED", "MANAGER", "PENDING", 7L, 9L);
        when(f.request().getEmployee().getId()).thenReturn(4L);
        assertThrows(BusinessRuleException.class, () -> service.managerDecision(10L, new ApprovalDecisionRequest("REJECT", " ")));
        service.managerDecision(10L, new ApprovalDecisionRequest("REJECT", "Outside policy"));
        verify(f.request()).setStatus("MANAGER_REJECTED");
        verify(f.request()).setCurrentStage(null);
        verify(f.step()).decide(eq("REJECTED"), any(), any(), eq("Outside policy"));
    }

    @Test void adminCanApproveManagerRecommendedRequest() {
        var f = setupRequest("PENDING_ADMIN_APPROVAL", "ADMIN", "PENDING", 7L, 9L);
        ApprovalStep managerStep = mock(ApprovalStep.class); when(managerStep.getStatus()).thenReturn("APPROVED");
        when(approvals.findByTravelRequest_IdAndStage(10L, "MANAGER")).thenReturn(Optional.of(managerStep));
        when(f.request().getEmployee().getId()).thenReturn(4L);
        service.adminDecision(10L, new ApprovalDecisionRequest("APPROVE", "Approved"));
        verify(f.request()).setStatus("APPROVED");
        verify(f.request()).setCurrentStage(null);
    }

    @Test void adminDeclineRequiresReason() {
        var f = setupRequest("PENDING_ADMIN_APPROVAL", "ADMIN", "PENDING", 7L, 9L);
        ApprovalStep managerStep = mock(ApprovalStep.class); when(managerStep.getStatus()).thenReturn("APPROVED");
        when(approvals.findByTravelRequest_IdAndStage(10L, "MANAGER")).thenReturn(Optional.of(managerStep));
        when(f.request().getEmployee().getId()).thenReturn(4L);
        assertThrows(BusinessRuleException.class, () -> service.adminDecision(10L, new ApprovalDecisionRequest("REJECT", null)));
        service.adminDecision(10L, new ApprovalDecisionRequest("REJECT", "Budget issue"));
        verify(f.request()).setStatus("ADMIN_REJECTED");
    }

    @Test void managerCannotApproveOwnRequest() {
        var f = setupRequest("SUBMITTED", "MANAGER", "PENDING", 7L, 9L);
        when(f.request().getEmployee().getId()).thenReturn(7L);
        assertThrows(BusinessRuleException.class, () -> service.managerDecision(10L, new ApprovalDecisionRequest("APPROVE", null)));
    }

    @Test void managerCannotReviewOutsideAssignedTeam() {
        var f = setupRequest("SUBMITTED", "MANAGER", "PENDING", 7L, 9L);
        AppUser employee = mock(AppUser.class), assignedManager = mock(AppUser.class);
        when(employee.getId()).thenReturn(4L); when(employee.getManagerUser()).thenReturn(assignedManager); when(assignedManager.getId()).thenReturn(22L);
        when(f.request().getEmployee()).thenReturn(employee);
        assertThrows(UnauthorizedOperationException.class, () -> service.managerDecision(10L, new ApprovalDecisionRequest("APPROVE", null)));
    }

    @Test void adminCannotOverrideManagerRejectionOrInvalidState() {
        var f = setupRequest("MANAGER_REJECTED", "ADMIN", "CANCELLED", 7L, 9L);
        assertThrows(BusinessRuleException.class, () -> service.adminDecision(10L, new ApprovalDecisionRequest("APPROVE", null)));
        verify(f.request(), never()).setStatus(anyString());
    }

    @Test void duplicateDecisionsAreRejectedAndRequestIsLocked() {
        var f = setupRequest("SUBMITTED", "MANAGER", "APPROVED", 7L, 9L);
        when(f.request().getEmployee().getId()).thenReturn(4L);
        assertThrows(BusinessRuleException.class, () -> service.managerDecision(10L, new ApprovalDecisionRequest("APPROVE", null)));
        verify(requests).findByIdForUpdate(10L);
        verify(f.request(), never()).setStatus(anyString());
    }

    @Test void employeeCannotDecisionWhenManagerRoleMissing() {
        doThrow(new UnauthorizedOperationException("Manager authority is required")).when(security).requireManager();
        assertThrows(UnauthorizedOperationException.class, () -> service.managerDecision(10L, new ApprovalDecisionRequest("APPROVE", null)));
        verify(requests, never()).findByIdForUpdate(any());
    }

    private Fixture setupRequest(String requestStatus, String stage, String stepStatus, long actorId, long employeeId) {
        when(security.requireActorId()).thenReturn(actorId);
        TravelRequest request = mock(TravelRequest.class); AppUser employee = mock(AppUser.class);
        when(request.getStatus()).thenReturn(requestStatus); when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(employeeId);
        AppUser manager = mock(AppUser.class); when(manager.getId()).thenReturn(actorId); when(employee.getManagerUser()).thenReturn(manager);
        ApprovalStep step = mock(ApprovalStep.class); when(step.getStatus()).thenReturn(stepStatus);
        when(requests.findByIdForUpdate(10L)).thenReturn(Optional.of(request));
        when(approvals.findByTravelRequest_IdAndStage(10L, stage)).thenReturn(Optional.of(step));
        when(users.findById(actorId)).thenReturn(Optional.of(mock(AppUser.class)));
        return new Fixture(request, step);
    }
    private record Fixture(TravelRequest request, ApprovalStep step) { }
}
