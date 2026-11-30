package com.aurelis.travel.service.policy;

import com.aurelis.travel.dto.policy.*;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.PolicyDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class TravelPolicyService {
    private final TravelPolicyRepository policies;
    private final TravelPolicyAllowedClassRepository allowedClasses;
    private final TravelRequestRepository requests;
    private final RequestPolicyEvaluationRepository evaluations;
    private final PolicyViolationRepository violations;
    private final DepartmentRepository departments;
    private final EntityManager entityManager;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final AppUserRepository users;

    public TravelPolicyService(TravelPolicyRepository policies, TravelPolicyAllowedClassRepository allowedClasses,
                               TravelRequestRepository requests, RequestPolicyEvaluationRepository evaluations,
                               PolicyViolationRepository violations, DepartmentRepository departments,
                               EntityManager entityManager, ServiceSecurityContext security, AuditService audit, AppUserRepository users) {
        this.policies = policies; this.allowedClasses = allowedClasses; this.requests = requests;
        this.evaluations = evaluations; this.violations = violations; this.departments = departments;
        this.entityManager = entityManager; this.security = security; this.audit = audit;
        this.users = users;
    }

    @Transactional
    public TravelPolicyResponse create(TravelPolicyCreateRequest request) {
        security.requireAdministrator(); lockPolicyScope(); validateRange(request.effectiveFrom(), request.effectiveTo());
        Department department = request.departmentId() == null ? null : departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        ensureNoOverlap(department == null ? null : department.getId(), request.effectiveFrom(), request.effectiveTo());
        TravelPolicy policy = policies.save(TravelPolicy.create(request.name().trim(), department, nextRevision(department == null ? null : department.getId()), true,
                request.budgetLimit(), request.currency(), request.effectiveFrom(), request.effectiveTo()));
        Set<String> values = canonicalClasses(request.allowedClasses());
        allowedClasses.saveAll(toAllowedRows(policy, values));
        audit.recordCurrentActor("TRAVEL_POLICY_CREATED", "travel_policy", policy.getId(), null, null, null, null);
        return PolicyDtoMapper.toResponse(policy, values);
    }

    /** Policy changes create a new revision; prior revisions remain for historical evaluations. */
    @Transactional
    public TravelPolicyResponse revise(Long policyId, TravelPolicyUpdateRequest request) {
        security.requireAdministrator(); lockPolicyScope();
        TravelPolicy prior = policies.findById(policyId).orElseThrow(() -> new ResourceNotFoundException("Travel policy", policyId));
        List<TravelPolicyAllowedClass> priorRows = allowedClasses.findById_PolicyId(policyId, PageRequest.of(0, 100)).getContent();
        Set<String> oldClasses = priorRows.stream().map(row -> row.getTravelClass().name()).collect(java.util.stream.Collectors.toSet());
        Department department = request.departmentId() == null ? prior.getDepartment() : departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        LocalDate from = request.effectiveFrom() == null ? prior.getEffectiveFrom() : request.effectiveFrom();
        LocalDate to = request.effectiveTo() == null ? prior.getEffectiveTo() : request.effectiveTo();
        validateRange(from, to);
        boolean priorActive = Boolean.TRUE.equals(prior.getActive());
        prior.setActive(false);
        String name = request.name() == null ? prior.getName() : request.name().trim();
        var budget = request.budgetLimit() == null ? prior.getBudgetLimit() : request.budgetLimit();
        String currency = request.currency() == null ? prior.getCurrency() : request.currency();
        boolean active = request.active() == null ? priorActive : request.active();
        Set<String> classes = request.allowedClasses() == null ? oldClasses : canonicalClasses(request.allowedClasses());
        if (active) ensureNoOverlap(department == null ? null : department.getId(), from, to);
        TravelPolicy next = policies.save(TravelPolicy.create(name, department, nextRevision(department == null ? null : department.getId()), active,
                budget, currency, from, to));
        Set<String> resultClasses = classes;
        allowedClasses.saveAll(toAllowedRows(next, resultClasses));
        audit.recordCurrentActor("TRAVEL_POLICY_REVISED", "travel_policy", next.getId(), null, null, null, null);
        return PolicyDtoMapper.toResponse(next, resultClasses);
    }

    @Transactional(readOnly = true)
    public Page<TravelPolicyResponse> findActiveForDepartment(Long departmentId, Pageable pageable) {
        requirePolicyReadScope(departmentId);
        Page<TravelPolicy> page = departmentId == null ? policies.findByDepartmentIsNullAndActive(true, pageable)
                : policies.findByDepartment_IdAndActive(departmentId, true, pageable);
        return page.map(policy -> PolicyDtoMapper.toResponse(policy,
                allowedClasses.findById_PolicyId(policy.getId(), PageRequest.of(0, 100)).map(x -> x.getTravelClass().name()).toSet()));
    }

    private void requirePolicyReadScope(Long requestedDepartmentId) {
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        boolean admin = authentication != null && authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (admin) return;
        boolean permittedRole = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_EMPLOYEE") || a.getAuthority().equals("ROLE_MANAGER"));
        if (!permittedRole) throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel policy read is not permitted for this role");
        Long actorId = security.requireActorId();
        Long ownDepartment = users.findById(actorId).map(u -> u.getDepartment() == null ? null : u.getDepartment().getId()).orElse(null);
        if (requestedDepartmentId != null && !java.util.Objects.equals(ownDepartment, requestedDepartmentId))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel policy is outside the current department scope");
    }

    @Transactional(readOnly = true)
    public TravelPolicy resolveApplicable(Long departmentId, LocalDate travelStart) {
        if (travelStart == null) throw new BusinessRuleException("Travel start date is required for policy resolution");
        List<TravelPolicy> candidates = new ArrayList<>();
        if (departmentId != null) candidates.addAll(policies.findByDepartment_IdAndActive(departmentId, true, PageRequest.of(0, 1000)).getContent());
        candidates.addAll(policies.findByDepartmentIsNullAndActive(true, PageRequest.of(0, 1000)).getContent());
        return candidates.stream().filter(p -> !p.getEffectiveFrom().isAfter(travelStart)
                        && (p.getEffectiveTo() == null || !p.getEffectiveTo().isBefore(travelStart)))
                .sorted(Comparator.comparing((TravelPolicy p) -> p.getDepartment() != null).reversed()
                        .thenComparing(TravelPolicy::getRevision, Comparator.reverseOrder()))
                .findFirst().orElseThrow(() -> new BusinessRuleException("No active travel policy applies to this department and date"));
    }

    @Transactional
    public PolicyEvaluationResponse evaluateRequest(Long requestId) {
        TravelRequest request = requests.findById(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        Long actorId = security.requireActorId();
        if (request.getEmployee() == null || !actorId.equals(request.getEmployee().getId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel request is not owned by the current actor");
        var existingEvaluation = evaluations.findByTravelRequest_Id(requestId);
        if (existingEvaluation.isPresent()) {
            RequestPolicyEvaluation evaluation = existingEvaluation.get();
            List<PolicyViolationResponse> previousViolations = violations.findByEvaluation_Id(evaluation.getId(), PageRequest.of(0, 500))
                    .map(PolicyDtoMapper::toResponse).getContent();
            return PolicyDtoMapper.toResponse(evaluation, previousViolations);
        }
        Long departmentId = request.getDepartmentSnapshot() != null ? request.getDepartmentSnapshot().getId()
                : request.getEmployee().getDepartment() == null ? null : request.getEmployee().getDepartment().getId();
        TravelPolicy policy = resolveApplicable(departmentId, request.getStartDate());
        Set<String> allowed = allowedClasses.findById_PolicyId(policy.getId(), PageRequest.of(0, 100))
                .map(row -> row.getTravelClass().name()).toSet();
        RequestPolicyEvaluation evaluation = evaluations.save(new RequestPolicyEvaluation(request, policy,
                policy.getRevision(), policy.getName(), policy.getBudgetLimit(), String.join(",", new TreeSet<>(allowed)), LocalDateTime.now()));
        List<PolicyViolation> found = new ArrayList<>();
        if (request.getEstimatedBudget() != null && request.getEstimatedBudget().compareTo(policy.getBudgetLimit()) > 0)
            found.add(PolicyViolation.create(evaluation, "BUDGET_LIMIT_EXCEEDED", "Estimated budget exceeds the applicable policy limit",
                    request.getEstimatedBudget().toPlainString(), policy.getBudgetLimit().toPlainString()));
        if (request.getTravelClass() != null && !allowed.contains(request.getTravelClass()))
            found.add(PolicyViolation.create(evaluation, "TRAVEL_CLASS_NOT_ALLOWED", "Requested travel class is not permitted by the applicable policy",
                    request.getTravelClass(), String.join(",", new TreeSet<>(allowed))));
        violations.saveAll(found);
        audit.recordCurrentActor("POLICY_EVALUATED", "travel_request", requestId, null, null, null, null);
        return PolicyDtoMapper.toResponse(evaluation, found.stream().map(PolicyDtoMapper::toResponse).toList());
    }

    private void lockPolicyScope() {
        PolicyScopeLock lock = entityManager.find(PolicyScopeLock.class, "GLOBAL", LockModeType.PESSIMISTIC_WRITE);
        if (lock == null) throw new ResourceNotFoundException("Policy scope lock", "GLOBAL");
    }
    private void ensureNoOverlap(Long departmentId, LocalDate from, LocalDate to) {
        Page<TravelPolicy> page = departmentId == null
                ? policies.findByDepartmentIsNullAndActive(true, PageRequest.of(0, 1000))
                : policies.findByDepartment_IdAndActive(departmentId, true, PageRequest.of(0, 1000));
        for (TravelPolicy existing : page.getContent()) {
            boolean disjoint = (existing.getEffectiveTo() != null && existing.getEffectiveTo().isBefore(from))
                    || (to != null && existing.getEffectiveFrom().isAfter(to));
            if (!disjoint) throw new BusinessRuleException("Active policy effective dates overlap for this department scope");
        }
        if (page.hasNext()) throw new BusinessRuleException("Policy scope has too many active revisions to validate safely");
    }
    private int nextRevision(Long departmentId) {
        int max = 0;
        int index = 0;
        Page<TravelPolicy> page;
        do {
            page = policies.findAll(PageRequest.of(index++, 500));
            for (TravelPolicy existing : page.getContent()) {
                Long existingDepartment = existing.getDepartment() == null ? null : existing.getDepartment().getId();
                if (Objects.equals(departmentId, existingDepartment)) max = Math.max(max, existing.getRevision());
            }
        } while (page.hasNext());
        return max + 1;
    }
    private static void validateRange(LocalDate from, LocalDate to) {
        if (from == null || (to != null && to.isBefore(from))) throw new BusinessRuleException("Invalid policy effective date range");
    }
    private static Set<String> canonicalClasses(Collection<String> values) {
        if (values == null || values.isEmpty()) throw new BusinessRuleException("At least one allowed travel class is required");
        Set<String> result = new TreeSet<>();
        for (String value : values) {
            try { result.add(TravelClass.valueOf(value).name()); }
            catch (RuntimeException ex) { throw new BusinessRuleException("Unsupported travel class: " + value); }
        }
        return result;
    }
    private static List<TravelPolicyAllowedClass> toAllowedRows(TravelPolicy policy, Set<String> values) {
        return values.stream().map(value -> TravelPolicyAllowedClass.create(policy, TravelClass.valueOf(value))).toList();
    }
}
