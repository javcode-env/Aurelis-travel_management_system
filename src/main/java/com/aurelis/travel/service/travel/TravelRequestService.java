package com.aurelis.travel.service.travel;

import com.aurelis.travel.dto.travel.*;
import com.aurelis.travel.dto.workflow.ApprovalStepResponse;
import com.aurelis.travel.entity.TravelRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.ApprovalStep;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.TravelRequestDtoMapper;
import com.aurelis.travel.mapper.WorkflowDtoMapper;
import com.aurelis.travel.repository.ApprovalStepRepository;
import com.aurelis.travel.repository.TravelRequestRepository;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class TravelRequestService {
    private final TravelRequestRepository requests;
    private final ApprovalStepRepository approvals;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final AppUserRepository users;
    private final RoleRepository roles;

    public TravelRequestService(TravelRequestRepository requests, ApprovalStepRepository approvals, ServiceSecurityContext security, AuditService audit,
                                AppUserRepository users, RoleRepository roles) {
        this.requests = requests; this.approvals = approvals; this.security = security; this.audit = audit; this.users = users; this.roles = roles;
    }

    @Transactional
    public TravelRequestResponse create(TravelRequestCreateRequest request) {
        security.requireEmployee();
        Long actorId = security.requireActorId();
        AppUser employee = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Employee", actorId));
        LocalDateTime now = LocalDateTime.now();
        TravelRequest entity = TravelRequest.draft(employee, now);
        entity.setDestination(request.destination().trim()); entity.setPurpose(request.purpose().trim());
        entity.setStartDate(request.startDate()); entity.setEndDate(request.endDate()); entity.setTripTimezone(request.tripTimezone());
        entity.setEstimatedBudget(request.estimatedBudget()); entity.setCurrency(request.currency()); entity.setTravelClass(request.travelClass());
        entity.setCurrentStage(null);
        return TravelRequestDtoMapper.toResponse(requests.save(entity));
    }

    @Transactional
    public TravelRequestResponse updateDraft(Long requestId, TravelRequestUpdateRequest update) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findByIdForUpdate(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        requireOwner(request, actorId);
        if (!"DRAFT".equals(request.getStatus()) || request.getSubmittedAt() != null)
            throw new BusinessRuleException("Submitted travel requests cannot be edited; create an itinerary amendment instead");
        if (update.destination() != null) request.setDestination(update.destination().trim());
        if (update.purpose() != null) request.setPurpose(update.purpose().trim());
        if (update.startDate() != null) request.setStartDate(update.startDate());
        if (update.endDate() != null) request.setEndDate(update.endDate());
        if (request.getStartDate() != null && request.getEndDate() != null && request.getEndDate().isBefore(request.getStartDate()))
            throw new BusinessRuleException("Travel end date must be on or after start date");
        if (update.tripTimezone() != null) request.setTripTimezone(update.tripTimezone());
        if (update.estimatedBudget() != null) request.setEstimatedBudget(update.estimatedBudget());
        if (update.currency() != null) request.setCurrency(update.currency());
        if (update.travelClass() != null) request.setTravelClass(update.travelClass());
        request.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("TRAVEL_REQUEST_DRAFT_UPDATED", "travel_request", requestId, null, null, null, null);
        return TravelRequestDtoMapper.toResponse(request);
    }

    @Transactional(readOnly = true)
    public TravelRequestResponse get(Long requestId) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findById(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        requireOwner(request, actorId);
        return TravelRequestDtoMapper.toResponse(request);
    }

    @Transactional(readOnly = true)
    public Page<TravelRequestSummaryResponse> listMine(Pageable pageable) {
        return requests.findByEmployee_Id(security.requireActorId(), pageable).map(TravelRequestDtoMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public Page<ApprovalStepResponse> approvalStatus(Long requestId, Pageable pageable) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findById(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        requireOwner(request, actorId);
        return approvals.findByTravelRequest_IdOrderByStepOrderAsc(requestId, pageable).map(WorkflowDtoMapper::toResponse);
    }

    @Transactional
    public TravelRequestResponse submit(Long requestId) {
        security.requireEmployee();
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findByIdForUpdate(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        requireOwner(request, actorId);
        if (request.getSubmittedAt() != null || !"DRAFT".equals(request.getStatus())) throw new BusinessRuleException("Only draft requests can be submitted");
        AppUser manager = request.getEmployee().getManagerUser();
        if (manager == null || !Boolean.TRUE.equals(manager.getActive())) throw new BusinessRuleException("An active assigned manager is required before submission");
        Role admin = roles.findByCode("ADMIN").orElseThrow(() -> new BusinessRuleException("ADMIN role is not configured"));
        var department = request.getEmployee().getDepartment();
        if (department != null) {
            request.setDepartmentSnapshot(department); request.setDepartmentCodeSnapshot(department.getCode()); request.setDepartmentNameSnapshot(department.getName());
        }
        LocalDateTime now = LocalDateTime.now(); request.setSubmittedAt(now); request.setStatus("SUBMITTED"); request.setCurrentStage("MANAGER"); request.setUpdatedAt(now);
        approvals.save(new ApprovalStep(request, 1, "MANAGER", manager, null, "PENDING", null));
        approvals.save(new ApprovalStep(request, 2, "ADMIN", null, admin, "PENDING", null));
        audit.recordCurrentActor("TRAVEL_REQUEST_SUBMITTED", "travel_request", requestId, "DRAFT", "SUBMITTED", null, null);
        return TravelRequestDtoMapper.toResponse(request);
    }

    private static void requireOwner(TravelRequest request, Long actorId) {
        if (request.getEmployee() == null || !actorId.equals(request.getEmployee().getId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel request is not owned by the current actor");
    }
}
