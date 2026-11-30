package com.aurelis.travel.service.expensepolicy;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.aurelis.travel.dto.expensepolicy.*;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.ExpensePolicyDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class ExpensePolicyManagementService {
    private static final Set<String> TYPES = Set.of("MAX_PER_ENTRY", "MAX_PER_DAY", "MAX_PER_NIGHT", "RECEIPT_REQUIRED_ABOVE", "MAX_CLAIM");
    private final ExpensePolicyRepository policies;
    private final ExpensePolicyVersionRepository versions;
    private final ExpensePolicyRuleRepository rules;
    private final DepartmentRepository departments;
    private final AppUserRepository users;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final EntityManager entityManager;

    public ExpensePolicyManagementService(ExpensePolicyRepository policies, ExpensePolicyVersionRepository versions,
                                          ExpensePolicyRuleRepository rules, DepartmentRepository departments,
                                          AppUserRepository users, ServiceSecurityContext security, AuditService audit,
                                          EntityManager entityManager) {
        this.policies = policies; this.versions = versions; this.rules = rules; this.departments = departments;
        this.users = users; this.security = security; this.audit = audit; this.entityManager = entityManager;
    }

    @Transactional
    public ExpensePolicyResponse create(ExpensePolicyCreateRequest request) {
        security.requireAdministrator(); lockPolicyScope();
        Department department = request.departmentId() == null ? null : departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        String key = department == null ? "GLOBAL" : "DEPARTMENT-" + department.getId();
        if (policies.findByScopeKey(key).isPresent()) throw new DuplicateResourceException("Expense policy scope", key);
        AppUser actor = actor();
        LocalDateTime now = LocalDateTime.now();
        ExpensePolicy policy = policies.save(ExpensePolicy.create(request.name().trim(), department, key, actor, now));
        audit.recordCurrentActor("EXPENSE_POLICY_CREATED", "expense_policy", policy.getId(), null, null,
                details("action", "CREATE", "scopeKey", key, "departmentId", department == null ? "GLOBAL" : department.getId().toString()), null);
        return ExpensePolicyDtoMapper.toResponse(policy);
    }

    @Transactional(readOnly = true)
    public Page<ExpensePolicyResponse> list(Pageable pageable) {
        security.requireAdministrator();
        return policies.findAll(pageable).map(ExpensePolicyDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ExpensePolicyResponse get(Long policyId) {
        security.requireAdministrator();
        return ExpensePolicyDtoMapper.toResponse(findPolicy(policyId));
    }

    @Transactional
    public ExpensePolicyResponse update(Long policyId, ExpensePolicyUpdateRequest request) {
        security.requireAdministrator(); lockPolicyScope();
        ExpensePolicy policy = findPolicy(policyId);
        String previousName = policy.getName();
        AppUser actor = actor();
        policy.setName(request.name().trim()); policy.setUpdatedBy(actor); policy.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("EXPENSE_POLICY_UPDATED", "expense_policy", policyId, null, null,
                details("action", "UPDATE", "previousName", previousName, "name", policy.getName()), null);
        return ExpensePolicyDtoMapper.toResponse(policy);
    }

    @Transactional(readOnly = true)
    public List<ExpensePolicyVersionResponse> history(Long policyId) {
        security.requireAdministrator();
        findPolicy(policyId);
        return versions.findByPolicy_IdOrderByRevisionDesc(policyId).stream().map(this::versionResponse).toList();
    }

    @Transactional
    public ExpensePolicyVersionResponse createVersion(Long policyId, ExpensePolicyVersionCreateRequest request) {
        security.requireAdministrator(); lockPolicyScope();
        ExpensePolicy policy = findPolicy(policyId);
        validateRange(request.effectiveFrom(), request.effectiveTo());
        List<ExpensePolicyRuleRequest> validated = validateRules(request.rules());
        int revision = versions.findFirstByPolicy_IdOrderByRevisionDesc(policyId).map(v -> v.getRevision() + 1).orElse(1);
        AppUser actor = actor();
        ExpensePolicyVersion version = versions.save(ExpensePolicyVersion.draft(policy, revision,
                request.effectiveFrom(), request.effectiveTo(), actor, LocalDateTime.now()));
        rules.saveAll(toEntities(version, validated));
        audit.recordCurrentActor("EXPENSE_POLICY_VERSION_CREATED", "expense_policy_version", version.getId(), null, "DRAFT",
                details("action", "CREATE_DRAFT", "policyId", policyId.toString(), "revision", Integer.toString(revision),
                        "effectiveFrom", request.effectiveFrom().toString(), "effectiveTo", string(request.effectiveTo())), null);
        return versionResponse(version);
    }

    @Transactional
    public ExpensePolicyVersionResponse updateVersion(Long policyId, Long versionId, ExpensePolicyVersionUpdateRequest request) {
        security.requireAdministrator(); lockPolicyScope();
        ExpensePolicyVersion version = findVersion(policyId, versionId);
        requireDraft(version);
        LocalDate from = request.effectiveFrom() == null ? version.getEffectiveFrom() : request.effectiveFrom();
        LocalDate to = request.effectiveTo() == null ? version.getEffectiveTo() : request.effectiveTo();
        validateRange(from, to);
        version.setEffectiveFrom(from); version.setEffectiveTo(to);
        if (request.rules() != null) {
            List<ExpensePolicyRuleRequest> validated = validateRules(request.rules());
            if (validated.isEmpty()) throw new BusinessRuleException("At least one expense policy rule is required");
            rules.deleteByPolicyVersion_Id(versionId);
            rules.saveAll(toEntities(version, validated));
        }
        ExpensePolicy policy = version.getPolicy();
        AppUser actor = actor(); policy.setUpdatedBy(actor); policy.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("EXPENSE_POLICY_VERSION_UPDATED", "expense_policy_version", versionId, "DRAFT", "DRAFT",
                details("action", "UPDATE_DRAFT", "policyId", policyId.toString(), "revision", version.getRevision().toString()), null);
        return versionResponse(version);
    }

    @Transactional
    public ExpensePolicyVersionResponse activateVersion(Long policyId, Long versionId) {
        security.requireAdministrator(); lockPolicyScope();
        ExpensePolicyVersion version = versions.findByIdForUpdate(versionId)
                .filter(v -> v.getPolicy().getId().equals(policyId))
                .orElseThrow(() -> new ResourceNotFoundException("Expense policy version", versionId));
        if (!Set.of("DRAFT", "INACTIVE").contains(version.getStatus()))
            throw new BusinessRuleException("Only draft or inactive policy versions can be activated");
        validateRange(version.getEffectiveFrom(), version.getEffectiveTo());
        List<ExpensePolicyRule> configuredRules = rules.findByPolicyVersion_IdOrderByRuleCode(versionId);
        if (configuredRules.isEmpty()) throw new BusinessRuleException("At least one expense policy rule is required before activation");
        for (ExpensePolicyVersion active : versions.findByPolicy_IdAndStatusOrderByRevisionDesc(policyId, "ACTIVE")) {
            if (Objects.equals(active.getId(), versionId)) continue;
            if (overlaps(active.getEffectiveFrom(), active.getEffectiveTo(), version.getEffectiveFrom(), version.getEffectiveTo()))
                throw new BusinessRuleException("Active expense policy versions cannot overlap within the same scope");
        }
        AppUser actor = actor(); LocalDateTime now = LocalDateTime.now();
        String previousStatus = version.getStatus();
        version.publish(actor, now);
        ExpensePolicy policy = version.getPolicy(); policy.setActive(true); policy.setUpdatedBy(actor); policy.setUpdatedAt(now);
        audit.recordCurrentActor("EXPENSE_POLICY_VERSION_ACTIVATED", "expense_policy_version", versionId, previousStatus, "ACTIVE",
                details("action", "ACTIVATE", "policyId", policyId.toString(), "revision", version.getRevision().toString(),
                        "effectiveFrom", version.getEffectiveFrom().toString(), "effectiveTo", string(version.getEffectiveTo())), null);
        return versionResponse(version);
    }

    @Transactional
    public ExpensePolicyVersionResponse deactivateVersion(Long policyId, Long versionId) {
        security.requireAdministrator(); lockPolicyScope();
        ExpensePolicyVersion version = versions.findByIdForUpdate(versionId)
                .filter(v -> v.getPolicy().getId().equals(policyId))
                .orElseThrow(() -> new ResourceNotFoundException("Expense policy version", versionId));
        if (!"ACTIVE".equals(version.getStatus())) throw new BusinessRuleException("Only an active policy version can be deactivated");
        version.setStatus("INACTIVE");
        ExpensePolicy policy = version.getPolicy(); AppUser actor = actor(); LocalDateTime now = LocalDateTime.now();
        boolean anotherActive = versions.findByPolicy_IdAndStatusOrderByRevisionDesc(policyId, "ACTIVE").stream()
                .anyMatch(other -> !other.getId().equals(versionId));
        policy.setActive(anotherActive); policy.setUpdatedBy(actor); policy.setUpdatedAt(now);
        audit.recordCurrentActor("EXPENSE_POLICY_VERSION_DEACTIVATED", "expense_policy_version", versionId, "ACTIVE", "INACTIVE",
                details("action", "DEACTIVATE", "policyId", policyId.toString(), "revision", version.getRevision().toString()), null);
        return versionResponse(version);
    }

    private ExpensePolicy findPolicy(Long id) {
        return policies.findById(id).orElseThrow(() -> new ResourceNotFoundException("Expense policy", id));
    }
    private ExpensePolicyVersion findVersion(Long policyId, Long versionId) {
        ExpensePolicyVersion version = versions.findById(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense policy version", versionId));
        if (!version.getPolicy().getId().equals(policyId)) throw new ResourceNotFoundException("Expense policy version", versionId);
        return version;
    }
    private ExpensePolicyVersionResponse versionResponse(ExpensePolicyVersion version) {
        return ExpensePolicyDtoMapper.toResponse(version, rules.findByPolicyVersion_IdOrderByRuleCode(version.getId()));
    }
    private AppUser actor() {
        Long actorId = security.requireActorId();
        return users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
    }
    private void lockPolicyScope() {
        PolicyScopeLock lock = entityManager.find(PolicyScopeLock.class, "GLOBAL", LockModeType.PESSIMISTIC_WRITE);
        if (lock == null) throw new ResourceNotFoundException("Policy scope lock", "GLOBAL");
    }
    private static void requireDraft(ExpensePolicyVersion version) {
        if (!"DRAFT".equals(version.getStatus())) throw new BusinessRuleException("Published expense policy versions are immutable");
    }
    private static void validateRange(LocalDate from, LocalDate to) {
        if (from == null || (to != null && to.isBefore(from))) throw new BusinessRuleException("Invalid expense policy effective date range");
    }
    private static boolean overlaps(LocalDate aFrom, LocalDate aTo, LocalDate bFrom, LocalDate bTo) {
        return (aTo == null || !aTo.isBefore(bFrom)) && (bTo == null || !bTo.isBefore(aFrom));
    }
    private static List<ExpensePolicyRuleRequest> validateRules(List<ExpensePolicyRuleRequest> input) {
        if (input == null || input.isEmpty()) throw new BusinessRuleException("At least one expense policy rule is required");
        Set<String> codes = new HashSet<>(); Set<String> shapes = new HashSet<>();
        for (ExpensePolicyRuleRequest r : input) {
            if (!TYPES.contains(r.ruleType())) throw new BusinessRuleException("Unsupported expense policy rule type");
            if (r.configuredAmount() == null || r.configuredAmount().signum() <= 0 || r.configuredAmount().scale() > 2 || r.configuredAmount().precision() > 15)
                throw new BusinessRuleException("Rule amount must be positive and fit DECIMAL(15,2)");
            String expectedScope = switch (r.ruleType()) {
                case "MAX_PER_ENTRY", "RECEIPT_REQUIRED_ABOVE" -> "ENTRY";
                case "MAX_PER_DAY" -> "DAY";
                case "MAX_PER_NIGHT" -> "NIGHT";
                case "MAX_CLAIM" -> "CLAIM";
                default -> throw new BusinessRuleException("Unsupported rule type");
            };
            if (!expectedScope.equals(r.limitScope())) throw new BusinessRuleException("Rule limit scope does not match its rule type");
            boolean requiresCategory = !"MAX_CLAIM".equals(r.ruleType());
            if (requiresCategory != (r.category() != null)) throw new BusinessRuleException("Rule category is invalid for its rule type");
            if ("MAX_PER_NIGHT".equals(r.ruleType()) && !"STAY".equals(r.category()))
                throw new BusinessRuleException("Per-night rules only apply to STAY expenses");
            if ("MAX_PER_DAY".equals(r.ruleType()) && !Set.of("FOOD", "TRANSPORT").contains(r.category()))
                throw new BusinessRuleException("Daily limits apply to FOOD or TRANSPORT expenses");
            if (!"INR".equals(r.currency())) throw new BusinessRuleException("Only INR policy amounts are supported");
            if (!Set.of("BLOCK", "WARNING").contains(r.enforcementLevel())) throw new BusinessRuleException("Rule enforcement must be BLOCK or WARNING");
            if (!codes.add(r.ruleCode())) throw new BusinessRuleException("Rule codes must be unique within a version");
            String shape = String.join("|", r.ruleType(), Objects.toString(r.category(), ""), r.limitScope());
            if (!shapes.add(shape)) throw new BusinessRuleException("Duplicate rule shape in expense policy version");
        }
        return List.copyOf(input);
    }
    private static List<ExpensePolicyRule> toEntities(ExpensePolicyVersion version, List<ExpensePolicyRuleRequest> requests) {
        return requests.stream().map(r -> ExpensePolicyRule.create(version, r.ruleCode(), r.ruleType(), r.category(),
                r.limitScope(), r.configuredAmount(), r.enforcementLevel())).toList();
    }
    private static String string(Object value) { return value == null ? "" : value.toString(); }
    private static ObjectNode details(String... pairs) {
        ObjectNode node = JsonNodeFactory.instance.objectNode();
        for (int i = 0; i + 1 < pairs.length; i += 2) node.put(pairs[i], pairs[i + 1]);
        return node;
    }
}
