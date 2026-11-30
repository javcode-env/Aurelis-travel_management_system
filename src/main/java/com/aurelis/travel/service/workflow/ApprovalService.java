package com.aurelis.travel.service.workflow;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.aurelis.travel.dto.travel.TravelRequestResponse;
import com.aurelis.travel.dto.workflow.ApprovalDecisionRequest;
import com.aurelis.travel.dto.workflow.ApprovalStepResponse;
import com.aurelis.travel.dto.workflow.ApprovalReviewResponse;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.TravelRequestDtoMapper;
import com.aurelis.travel.mapper.WorkflowDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.mapper.PolicyDtoMapper;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class ApprovalService {
    private final ApprovalStepRepository approvals;
    private final TravelRequestRepository requests;
    private final AppUserRepository users;
    private final RoleRepository roles;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final RequestPolicyEvaluationRepository evaluations;
    private final PolicyViolationRepository violations;

    public ApprovalService(ApprovalStepRepository approvals, TravelRequestRepository requests,
                           AppUserRepository users, RoleRepository roles, ServiceSecurityContext security,
                           AuditService audit, RequestPolicyEvaluationRepository evaluations,
                           PolicyViolationRepository violations) {
        this.approvals = approvals; this.requests = requests; this.users = users; this.roles = roles;
        this.security = security; this.audit = audit; this.evaluations = evaluations; this.violations = violations;
    }

    @Transactional(readOnly = true)
    public Page<TravelRequestResponse> managerQueue(Pageable pageable) {
        security.requireManager();
        Long actor = security.requireActorId();
        return requests.findTeamRequests(actor, java.util.List.of("SUBMITTED"), pageable).map(TravelRequestDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public TravelRequestResponse managerDetails(Long id) {
        security.requireManager();
        Long actor = security.requireActorId();
        TravelRequest request = requests.findById(id).orElseThrow(() -> new ResourceNotFoundException("Travel request", id));
        requireManagerScope(request, actor);
        return TravelRequestDtoMapper.toResponse(request);
    }

    @Transactional(readOnly = true)
    public Page<TravelRequestResponse> adminQueue(Pageable pageable) {
        security.requireAdministrator();
        return requests.findByStatus("PENDING_ADMIN_APPROVAL", pageable).map(TravelRequestDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ApprovalReviewResponse adminDetails(Long id) {
        security.requireAdministrator();
        TravelRequest request = requests.findById(id).orElseThrow(() -> new ResourceNotFoundException("Travel request", id));
        ApprovalStep manager = approvals.findByTravelRequest_IdAndStage(id, "MANAGER")
                .orElseThrow(() -> new BusinessRuleException("Manager decision is unavailable"));
        var evaluation = evaluations.findByTravelRequest_Id(id).map(e -> {
            var details = violations.findByEvaluation_Id(e.getId(), Pageable.unpaged()).getContent().stream().map(PolicyDtoMapper::toResponse).toList();
            return PolicyDtoMapper.toResponse(e, details);
        }).orElse(null);
        return new ApprovalReviewResponse(TravelRequestDtoMapper.toResponse(request), WorkflowDtoMapper.toResponse(manager), evaluation);
    }

    @Transactional(readOnly = true)
    public Page<ApprovalStepResponse> history(String stage, Pageable pageable) {
        String requiredStage = switch (stage) {
            case "MANAGER" -> { security.requireManager(); yield stage; }
            case "ADMIN" -> { security.requireAdministrator(); yield stage; }
            default -> throw new BusinessRuleException("Unsupported approval stage");
        };
        return approvals.findByDecisionActor_IdAndStageOrderByDecisionAtDesc(security.requireActorId(), requiredStage, pageable)
                .map(WorkflowDtoMapper::toResponse);
    }

    @Transactional
    public ApprovalStepResponse managerDecision(Long requestId, ApprovalDecisionRequest decision) {
        security.requireManager();
        return decide(requestId, "MANAGER", decision);
    }

    @Transactional
    public ApprovalStepResponse adminDecision(Long requestId, ApprovalDecisionRequest decision) {
        security.requireAdministrator();
        return decide(requestId, "ADMIN", decision);
    }

    private ApprovalStepResponse decide(Long requestId, String stage, ApprovalDecisionRequest input) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        if (actorId.equals(request.getEmployee().getId())) throw new BusinessRuleException("Employees cannot approve their own travel requests");
        if ("MANAGER".equals(stage)) requireManagerScope(request, actorId);
        String expectedRequestStatus = "MANAGER".equals(stage) ? "SUBMITTED" : "PENDING_ADMIN_APPROVAL";
        if (!expectedRequestStatus.equals(request.getStatus()))
            throw new BusinessRuleException("Travel request is not awaiting a " + stage + " decision");
        ApprovalStep step = approvals.findByTravelRequest_IdAndStage(requestId, stage)
                .orElseThrow(() -> new BusinessRuleException("Approval step is unavailable for this request"));
        if (!"PENDING".equals(step.getStatus())) throw new BusinessRuleException("This approval decision has already been recorded");
        if ("ADMIN".equals(stage) && approvals.findByTravelRequest_IdAndStage(requestId, "MANAGER")
                .filter(manager -> "APPROVED".equals(manager.getStatus())).isEmpty())
            throw new BusinessRuleException("Admin review requires a Manager recommendation");
        boolean approve = "APPROVE".equals(input.status());
        boolean reject = "REJECT".equals(input.status());
        if (!approve && !reject) throw new BusinessRuleException("Decision status must be APPROVE or REJECT");
        String comment = input.decisionComment() == null ? null : input.decisionComment().trim();
        if (reject && (comment == null || comment.isBlank())) throw new BusinessRuleException("A reason is required when declining a request");
        LocalDateTime now = LocalDateTime.now();
        AppUser actor = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
        String previous = request.getStatus();
        String stepStatus = reject ? "REJECTED" : "APPROVED";
        String next = "MANAGER".equals(stage)
                ? (reject ? "MANAGER_REJECTED" : "PENDING_ADMIN_APPROVAL")
                : (reject ? "ADMIN_REJECTED" : "APPROVED");
        step.decide(stepStatus, actor, now, comment);
        request.setStatus(next);
        request.setCurrentStage(reject || "ADMIN".equals(stage) ? null : "ADMIN");
        request.setUpdatedAt(now);
        if ("MANAGER".equals(stage) && reject) {
            approvals.findByTravelRequest_IdAndStage(requestId, "ADMIN").ifPresent(admin -> admin.setStatus("CANCELLED"));
        }
        audit.recordCurrentActor("TRAVEL_REQUEST_" + stage + "_" + stepStatus, "travel_request", requestId,
                previous, next, decisionDetails(stage, input.status(), comment), null);
        return WorkflowDtoMapper.toResponse(step);
    }

    private static JsonNode decisionDetails(String stage, String action, String reason) {
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        details.put("approvalStage", stage);
        details.put("action", action);
        if (reason == null) details.putNull("reason"); else details.put("reason", reason);
        return details;
    }

    private static void requireManagerScope(TravelRequest request, Long actorId) {
        if (request.getEmployee().getManagerUser() == null || !actorId.equals(request.getEmployee().getManagerUser().getId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel request is outside the current manager's assigned team");
    }
}
