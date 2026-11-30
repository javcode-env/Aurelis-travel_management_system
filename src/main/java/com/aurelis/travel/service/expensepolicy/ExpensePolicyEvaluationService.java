package com.aurelis.travel.service.expensepolicy;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.aurelis.travel.dto.expensepolicy.*;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.mapper.ExpensePolicyDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.expense.storage.ReceiptStorageService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class ExpensePolicyEvaluationService {
    private final ExpensePolicyRepository policies;
    private final ExpensePolicyVersionRepository versions;
    private final ExpensePolicyRuleRepository rules;
    private final ExpenseClaimRepository claims;
    private final TravelRequestRepository requests;
    private final ExpenseEntryRepository entries;
    private final ReceiptRepository receipts;
    private final ReceiptStorageService storage;
    private final ExpenseClaimPolicyEvaluationRepository evaluations;
    private final ExpensePolicyViolationRepository violations;
    private final ExpensePolicyAcknowledgementRepository acknowledgements;
    private final AuditEventRepository auditEvents;
    private final AppUserRepository users;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final ExpensePolicyEngine engine = new ExpensePolicyEngine();

    public ExpensePolicyEvaluationService(ExpensePolicyRepository policies, ExpensePolicyVersionRepository versions,
                                          ExpensePolicyRuleRepository rules, ExpenseClaimRepository claims,
                                          TravelRequestRepository requests, ExpenseEntryRepository entries, ReceiptRepository receipts,
                                          ReceiptStorageService storage, ExpenseClaimPolicyEvaluationRepository evaluations,
                                          ExpensePolicyViolationRepository violations,
                                          ExpensePolicyAcknowledgementRepository acknowledgements,
                                          AuditEventRepository auditEvents, AppUserRepository users,
                                          ServiceSecurityContext security, AuditService audit) {
        this.policies = policies; this.versions = versions; this.rules = rules; this.claims = claims; this.requests = requests;
        this.entries = entries; this.receipts = receipts; this.storage = storage; this.evaluations = evaluations;
        this.violations = violations; this.acknowledgements = acknowledgements; this.auditEvents = auditEvents;
        this.users = users; this.security = security; this.audit = audit;
    }

    @Transactional(readOnly = true)
    public ApplicableExpensePolicyResponse applicableForTravelRequest(Long travelRequestId) {
        TravelRequest request = requests.findById(travelRequestId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel request", travelRequestId));
        authorizeRequestRead(request);
        Long departmentId = request.getDepartmentSnapshot() == null ? null : request.getDepartmentSnapshot().getId();
        ExpensePolicyVersion version = resolve(departmentId, request.getStartDate());
        if (version == null) return new ApplicableExpensePolicyResponse(null, null, true, "NO_APPLICABLE_POLICY",
                "No active expense policy applies. The claim may be submitted and will require Finance attention.");
        return new ApplicableExpensePolicyResponse(ExpensePolicyDtoMapper.toResponse(version.getPolicy()),
                ExpensePolicyDtoMapper.toResponse(version, rules.findByPolicyVersion_IdOrderByRuleCode(version.getId())),
                false, null, "Applicable expense policy resolved from the travel request department snapshot and trip start date.");
    }

    @Transactional
    public ExpensePolicyEvaluationResponse preview(Long claimId) {
        ExpenseClaim claim = claims.findById(claimId).orElseThrow(() -> new ResourceNotFoundException("Expense claim", claimId));
        requireOwner(claim);
        if (!"DRAFT".equals(claim.getStatus())) throw new BusinessRuleException("Policy preview is available only for draft claims");
        ExpensePolicyEvaluationResponse result = evaluate(claim, false).response();
        audit.recordCurrentActor("EXPENSE_POLICY_PREVIEWED", "expense_claim", claimId, "DRAFT", "DRAFT",
                details("action", "PREVIEW", "policyVersionId", result.policyVersionId() == null ? "" : result.policyVersionId().toString(),
                        "outcome", result.outcome()), null);
        return result;
    }

    /** Persists every submission attempt, including blocking attempts, so the caller can return HTTP 422 after commit. */
    @Transactional
    public EvaluationResult evaluateForSubmission(ExpenseClaim claim) {
        return evaluate(claim, true);
    }

    @Transactional(readOnly = true)
    public ExpensePolicyEvaluationResponse latestForClaim(Long claimId) {
        return evaluations.findFirstByClaim_IdOrderByAttemptNumberDesc(claimId).map(this::response)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public ExpenseClaimPolicyEvaluation latestEvaluation(Long claimId) {
        return evaluations.findFirstByClaim_IdOrderByAttemptNumberDesc(claimId).orElse(null);
    }

    @Transactional(readOnly = true)
    public long warningCount(Long evaluationId) {
        return violations.countByEvaluation_IdAndSeverity(evaluationId, "WARNING");
    }

    @Transactional
    public void acknowledgeWarnings(Long claimId, ExpenseClaimPolicyEvaluation evaluation, String explanation) {
        security.requireFinanceOperator();
        if (evaluation == null || !evaluation.getClaim().getId().equals(claimId))
            throw new BusinessRuleException("No policy evaluation is available for this claim");
        if ("BLOCK".equals(evaluation.getOutcome()))
            throw new BusinessRuleException("Blocking policy violations cannot be overridden by warning acknowledgement");
        if (violations.countByEvaluation_IdAndSeverity(evaluation.getId(), "WARNING") == 0)
            throw new BusinessRuleException("This expense claim has no policy warnings to acknowledge");
        if (explanation == null || explanation.isBlank())
            throw new BusinessRuleException("A nonblank explanation is required to acknowledge policy warnings");
        if (acknowledgements.findByEvaluation_Id(evaluation.getId()).isPresent())
            throw new BusinessRuleException("Policy warnings have already been acknowledged for this evaluation");
        Long actorId = security.requireActorId();
        AppUser actor = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
        String comment = explanation.trim();
        var event = audit.recordCurrentActor("EXPENSE_POLICY_WARNINGS_ACKNOWLEDGED", "expense_claim_policy_evaluation",
                evaluation.getId(), null, null, details("action", "ACKNOWLEDGE_WARNINGS", "claimId", claimId.toString(),
                        "explanation", comment), null);
        ExpensePolicyAcknowledgement acknowledgement = ExpensePolicyAcknowledgement.create(evaluation, evaluation.getClaim(),
                actor, LocalDateTime.now(), comment);
        acknowledgement.setAuditEvent(auditEvents.getReferenceById(event.id()));
        acknowledgements.save(acknowledgement);
    }

    private EvaluationResult evaluate(ExpenseClaim claim, boolean persist) {
        List<ExpenseEntry> allEntries = allEntries(claim.getId());
        TravelRequest request = claim.getTravelRequest();
        Department departmentSnapshot = request.getDepartmentSnapshot();
        Long departmentId = departmentSnapshot == null ? null : departmentSnapshot.getId();
        ExpensePolicyVersion version = resolve(departmentId, request.getStartDate());
        List<ExpensePolicyEngine.Finding> findings;
        if (version == null) {
            findings = List.of(new ExpensePolicyEngine.Finding("NO_APPLICABLE_POLICY", "WARNING", null, null, null,
                    null, null, "No active expense policy applies to the trip.", "Finance must review the claim without configured expense limits."));
        } else {
            Set<Long> validReceiptEntries = validReceiptEntries(allEntries);
            findings = engine.evaluate(allEntries, rules.findByPolicyVersion_IdOrderByRuleCode(version.getId()),
                    validReceiptEntries, claim.getTotalAmount());
        }
        boolean blocked = findings.stream().anyMatch(f -> "BLOCK".equals(f.severity()));
        boolean warned = findings.stream().anyMatch(f -> "WARNING".equals(f.severity()));
        String outcome = blocked ? "BLOCK" : warned ? "WARNING" : "PASS";
        String summary = findings.size() + " policy finding(s): " + findings.stream().filter(f -> "BLOCK".equals(f.severity())).count()
                + " blocking and " + findings.stream().filter(f -> "WARNING".equals(f.severity())).count() + " warning(s).";
        LocalDateTime now = LocalDateTime.now();
        int attempt = evaluations.countByClaim_Id(claim.getId()) + 1;
        ExpenseClaimPolicyEvaluation evaluation = ExpenseClaimPolicyEvaluation.create(claim, attempt, version,
                departmentSnapshot, request.getDepartmentCodeSnapshot(), request.getDepartmentNameSnapshot(), now,
                claim.getTotalAmount(), outcome, summary);
        if (persist) {
            ExpenseClaimPolicyEvaluation savedEvaluation = evaluations.save(evaluation);
            List<ExpensePolicyViolation> stored = findings.stream().map(f -> ExpensePolicyViolation.create(savedEvaluation,
                    f.expenseEntry(), f.ruleCode(), f.severity(), f.category(), f.affectedDate(), f.observedAmount(),
                    f.configuredAmount(), f.explanation(), f.suggestedCorrection())).toList();
            violations.saveAll(stored);
            evaluation = savedEvaluation;
            audit.recordCurrentActor("EXPENSE_POLICY_EVALUATED", "expense_claim_policy_evaluation", evaluation.getId(), null, outcome,
                    details("action", "EVALUATE", "claimId", claim.getId().toString(), "attempt", Integer.toString(attempt),
                            "policyVersionId", version == null ? "" : version.getId().toString(), "outcome", outcome), null);
            if (blocked) audit.recordCurrentActor("EXPENSE_CLAIM_POLICY_BLOCKED", "expense_claim", claim.getId(), "DRAFT", "DRAFT",
                    details("action", "SUBMISSION_BLOCKED", "evaluationId", evaluation.getId().toString()), null);
            if (warned) audit.recordCurrentActor("EXPENSE_POLICY_WARNING_GENERATED", "expense_claim", claim.getId(), "DRAFT", "DRAFT",
                    details("action", "WARNING_GENERATED", "evaluationId", evaluation.getId().toString()), null);
        }
        ExpensePolicyEvaluationResponse response = persist ? response(evaluation) : response(evaluation, findings);
        return new EvaluationResult(evaluation, findings, blocked, response);
    }

    private ExpensePolicyEvaluationResponse response(ExpenseClaimPolicyEvaluation evaluation) {
        List<ExpensePolicyViolationResponse> violationResponses = violations.findByEvaluation_IdOrderById(evaluation.getId())
                .stream().map(ExpensePolicyDtoMapper::toResponse).toList();
        return buildResponse(evaluation, violationResponses);
    }

    private ExpensePolicyEvaluationResponse response(ExpenseClaimPolicyEvaluation evaluation, List<ExpensePolicyEngine.Finding> findings) {
        var violationResponses = findings.stream().map(f -> new ExpensePolicyViolationResponse(null, f.ruleCode(), f.severity(), f.category(),
                f.expenseEntry() == null ? null : f.expenseEntry().getId(), f.affectedDate(), f.observedAmount(), f.configuredAmount(),
                f.explanation(), f.suggestedCorrection())).toList();
        return buildResponse(evaluation, violationResponses);
    }

    private ExpensePolicyEvaluationResponse buildResponse(ExpenseClaimPolicyEvaluation evaluation,
                                                           List<ExpensePolicyViolationResponse> violationResponses) {
        ExpensePolicyAcknowledgement acknowledgement = evaluation.getId() == null ? null
                : acknowledgements.findByEvaluation_Id(evaluation.getId()).orElse(null);
        ExpensePolicyAcknowledgementResponse ackResponse = acknowledgement == null ? null
                : new ExpensePolicyAcknowledgementResponse(acknowledgement.getActor().getId(), acknowledgement.getAcknowledgedAt(), acknowledgement.getExplanation());
        ExpensePolicyVersion version = evaluation.getPolicyVersion();
        return new ExpensePolicyEvaluationResponse(evaluation.getId(), evaluation.getClaim().getId(), evaluation.getAttemptNumber(),
                version == null ? null : version.getPolicy().getId(), version == null ? null : version.getId(), evaluation.getPolicyRevision(),
                version == null ? null : version.getPolicy().getName(),
                evaluation.getDepartmentSnapshot() == null ? null : evaluation.getDepartmentSnapshot().getId(),
                evaluation.getDepartmentCodeSnapshot(), evaluation.getDepartmentNameSnapshot(), evaluation.getEvaluatedAt(),
                evaluation.getClaimTotal(), evaluation.getOutcome(), evaluation.getSummary(), ackResponse, violationResponses);
    }

    private ExpensePolicyVersion resolve(Long departmentId, java.time.LocalDate tripStart) {
        if (tripStart == null) return null;
        if (departmentId != null) {
            ExpensePolicy departmentPolicy = policies.findByDepartment_Id(departmentId).orElse(null);
            ExpensePolicyVersion scoped = resolveFromPolicy(departmentPolicy, tripStart);
            if (scoped != null) return scoped;
        }
        return resolveFromPolicy(policies.findByDepartmentIsNull().orElse(null), tripStart);
    }
    private ExpensePolicyVersion resolveFromPolicy(ExpensePolicy policy, java.time.LocalDate tripStart) {
        if (policy == null || !Boolean.TRUE.equals(policy.getActive())) return null;
        return versions.findByPolicy_IdAndStatusOrderByRevisionDesc(policy.getId(), "ACTIVE").stream()
                .filter(v -> !v.getEffectiveFrom().isAfter(tripStart)
                        && (v.getEffectiveTo() == null || !v.getEffectiveTo().isBefore(tripStart)))
                .findFirst().orElse(null);
    }
    private Set<Long> validReceiptEntries(List<ExpenseEntry> allEntries) {
        Set<Long> valid = new HashSet<>();
        for (ExpenseEntry entry : allEntries) {
            Receipt receipt = receipts.findByExpenseEntry_Id(entry.getId()).orElse(null);
            if (receipt == null) continue;
            try {
                if (storage.verify(receipt.getStorageKey(), receipt.getSizeBytes(), receipt.getDetectedMime())) valid.add(entry.getId());
            } catch (IOException ignored) { }
        }
        return valid;
    }
    private List<ExpenseEntry> allEntries(Long claimId) {
        List<ExpenseEntry> result = new ArrayList<>(); int pageNo = 0; Page<ExpenseEntry> page;
        do { page = entries.findByClaim_IdOrderByExpenseDateAsc(claimId, PageRequest.of(pageNo++, 500)); result.addAll(page.getContent()); }
        while (page.hasNext());
        return result;
    }
    private void authorizeRequestRead(TravelRequest request) {
        Long actorId = security.requireActorId();
        if (request.getEmployee() != null && actorId.equals(request.getEmployee().getId())) return;
        security.requireFinanceOperator();
    }
    private void requireOwner(ExpenseClaim claim) {
        Long actorId = security.requireActorId();
        if (claim.getTravelRequest().getEmployee() == null || !actorId.equals(claim.getTravelRequest().getEmployee().getId()))
            throw new UnauthorizedOperationException("Expense claim is not owned by the current actor");
    }
    private static ObjectNode details(String... pairs) {
        ObjectNode node = JsonNodeFactory.instance.objectNode();
        for (int i = 0; i + 1 < pairs.length; i += 2) node.put(pairs[i], pairs[i + 1]);
        return node;
    }

    public record EvaluationResult(ExpenseClaimPolicyEvaluation evaluation, List<ExpensePolicyEngine.Finding> findings,
                                   boolean blocked, ExpensePolicyEvaluationResponse response) { }
}
