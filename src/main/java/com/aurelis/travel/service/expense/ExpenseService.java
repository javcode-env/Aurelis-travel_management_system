package com.aurelis.travel.service.expense;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.aurelis.travel.dto.expense.*;
import com.aurelis.travel.dto.policy.PolicyViolationResponse;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.mapper.ExpenseDtoMapper;
import com.aurelis.travel.mapper.PolicyDtoMapper;
import com.aurelis.travel.mapper.TravelRequestDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.expense.storage.ReceiptFileValidator;
import com.aurelis.travel.service.expense.storage.ReceiptStorageService;
import com.aurelis.travel.service.expensepolicy.ExpensePolicyEvaluationService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class ExpenseService {
    private static final int MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
    private static final String DRAFT = "DRAFT";
    private static final String PENDING_FINANCE_REVIEW = "PENDING_FINANCE_REVIEW";
    private static final String APPROVED = "APPROVED";
    private static final String REJECTED = "REJECTED";
    private static final String REIMBURSED = "REIMBURSED";

    private final ExpenseClaimRepository claims;
    private final ExpenseEntryRepository entries;
    private final ReceiptRepository receipts;
    private final ReimbursementRepository reimbursements;
    private final TravelRequestRepository requests;
    private final AppUserRepository users;
    private final RequestPolicyEvaluationRepository evaluations;
    private final PolicyViolationRepository violations;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final ReceiptStorageService receiptStorage;
    private final ReceiptFileValidator receiptFileValidator;
    private final ExpensePolicyEvaluationService policyEvaluations;

    public ExpenseService(ExpenseClaimRepository claims, ExpenseEntryRepository entries, ReceiptRepository receipts,
                          ReimbursementRepository reimbursements, TravelRequestRepository requests, AppUserRepository users,
                          RequestPolicyEvaluationRepository evaluations, PolicyViolationRepository violations,
                          ServiceSecurityContext security, AuditService audit,
                          ReceiptStorageService receiptStorage, ReceiptFileValidator receiptFileValidator,
                          ExpensePolicyEvaluationService policyEvaluations) {
        this.claims = claims; this.entries = entries; this.receipts = receipts; this.reimbursements = reimbursements;
        this.requests = requests; this.users = users; this.evaluations = evaluations; this.violations = violations;
        this.security = security; this.audit = audit; this.receiptStorage = receiptStorage;
        this.receiptFileValidator = receiptFileValidator;
        this.policyEvaluations = policyEvaluations;
    }

    @Transactional
    public ExpenseClaimResponse createClaim(ExpenseClaimCreateRequest input) {
        security.requireEmployee();
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findById(input.travelRequestId())
                .orElseThrow(() -> new ResourceNotFoundException("Travel request", input.travelRequestId()));
        requireOwner(request, actorId);
        if (!"APPROVED".equals(request.getStatus()))
            throw new BusinessRuleException("Expense claims can only be created for approved travel requests");
        if (claims.findByTravelRequest_Id(request.getId()).isPresent())
            throw new DuplicateResourceException("Expense claim for travel request", request.getId().toString());
        ExpenseClaim claim = claims.save(ExpenseClaim.create(request, DRAFT));
        audit.recordCurrentActor("EXPENSE_CLAIM_CREATED", "expense_claim", claim.getId(), null, DRAFT,
                details("action", "CREATE"), null);
        return ExpenseDtoMapper.toResponse(claim);
    }

    @Transactional(readOnly = true)
    public Page<ExpenseClaimResponse> listMine(Pageable pageable) {
        return claims.findByTravelRequest_Employee_IdOrderBySubmittedAtDesc(security.requireActorId(), pageable)
                .map(ExpenseDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ExpenseClaimResponse getClaim(Long claimId) {
        ExpenseClaim claim = findClaim(claimId);
        requireOwner(claim);
        return ExpenseDtoMapper.toResponse(claim);
    }

    @Transactional(readOnly = true)
    public ExpenseClaimResponse getClaimForRequest(Long requestId) {
        TravelRequest request = ownedRequest(requestId);
        ExpenseClaim claim = claims.findByTravelRequest_Id(request.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Expense claim for request", requestId));
        return ExpenseDtoMapper.toResponse(claim);
    }

    @Transactional
    public ExpenseEntryResponse addEntry(ExpenseEntryRequest input) {
        ExpenseClaim claim = lockClaim(input.claimId());
        requireOwner(claim);
        requireDraft(claim);
        validateEntry(input, claim.getTravelRequest());
        ExpenseEntry entry = entries.save(ExpenseEntry.create(claim, ExpenseEntry.Category.valueOf(input.category()),
                input.expenseDate(), input.nights(), input.amount(), "INR", input.description(), LocalDateTime.now()));
        recalculateTotal(claim);
        audit.recordCurrentActor("EXPENSE_ENTRY_ADDED", "expense_claim", claim.getId(), null, null,
                details("entryId", entry.getId().toString()), null);
        return ExpenseDtoMapper.toResponse(entry);
    }

    @Transactional
    public ExpenseEntryResponse updateEntry(Long entryId, ExpenseEntryRequest input) {
        ExpenseEntry found = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        Long claimId = found.getClaim().getId();
        ExpenseClaim claim = lockClaim(claimId);
        requireOwner(claim);
        requireDraft(claim);
        if (!claimId.equals(input.claimId())) throw new BusinessRuleException("Expense entry cannot be moved between claims");
        validateEntry(input, claim.getTravelRequest());
        ExpenseEntry entry = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        entry.setCategory(ExpenseEntry.Category.valueOf(input.category()));
        entry.setNights(input.nights());
        entry.setExpenseDate(input.expenseDate());
        entry.setAmount(input.amount());
        entry.setCurrency("INR");
        entry.setDescription(input.description());
        entry.setUpdatedAt(LocalDateTime.now());
        recalculateTotal(claim);
        audit.recordCurrentActor("EXPENSE_ENTRY_UPDATED", "expense_entry", entryId, null, null, null, null);
        return ExpenseDtoMapper.toResponse(entry);
    }

    @Transactional(readOnly = true)
    public Page<ExpenseEntryResponse> listEntries(Long claimId, Pageable pageable) {
        ExpenseClaim claim = findClaim(claimId);
        requireOwner(claim);
        return entries.findByClaim_IdOrderByExpenseDateAsc(claimId, pageable).map(ExpenseDtoMapper::toResponse);
    }

    @Transactional
    public ReceiptResponse recordReceiptMetadata(Long entryId, String originalName, String storageKey,
                                                  String detectedMime, Integer sizeBytes) {
        ExpenseEntry entry = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        ExpenseClaim claim = lockClaim(entry.getClaim().getId());
        requireOwner(claim);
        requireDraft(claim);
        if (sizeBytes == null || sizeBytes <= 0 || sizeBytes > MAX_RECEIPT_BYTES)
            throw new BusinessRuleException("Receipt size must be between 1 byte and 5 MB");
        if (originalName == null || originalName.isBlank() || originalName.length() > 255
                || storageKey == null || storageKey.isBlank() || storageKey.length() > 255
                || detectedMime == null || detectedMime.isBlank() || detectedMime.length() > 100)
            throw new BusinessRuleException("Receipt metadata is invalid");
        if (receipts.findByExpenseEntry_Id(entryId).isPresent())
            throw new DuplicateResourceException("Receipt for expense entry", entryId.toString());
        if (receipts.findByStorageKey(storageKey).isPresent())
            throw new DuplicateResourceException("Receipt storage key", storageKey);
        Receipt receipt = receipts.save(Receipt.create(entry, originalName.trim(), storageKey.trim(), detectedMime.trim(), sizeBytes, LocalDateTime.now()));
        audit.recordCurrentActor("RECEIPT_METADATA_RECORDED", "expense_entry", entryId, null, null, null, null);
        return ExpenseDtoMapper.toResponse(receipt);
    }

    @Transactional
    public ReceiptResponse uploadReceipt(Long entryId, MultipartFile file) {
        ExpenseEntry entry = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        ExpenseClaim claim = lockClaim(entry.getClaim().getId());
        requireOwner(claim);
        requireDraft(claim);
        if (receipts.findByExpenseEntry_Id(entryId).isPresent())
            throw new DuplicateResourceException("Receipt for expense entry", entryId.toString());

        ReceiptFileValidator.ValidatedReceipt validated = receiptFileValidator.validate(file);
        String storageKey = UUID.randomUUID().toString();
        try {
            receiptStorage.store(storageKey, new ByteArrayInputStream(validated.content()));
        } catch (IOException exception) {
            throw new IllegalStateException("Receipt content could not be stored");
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try { receiptStorage.delete(storageKey); } catch (IOException ignored) { }
                    }
                }
            });
        }
        Receipt receipt = receipts.save(Receipt.create(entry, validated.originalName(), storageKey,
                validated.contentType(), validated.content().length, LocalDateTime.now()));
        audit.recordCurrentActor("RECEIPT_UPLOADED", "receipt", receipt.getId(), null, null,
                details("operation", "UPLOAD", "expenseEntryId", entryId.toString()), null);
        return ExpenseDtoMapper.toResponse(receipt);
    }

    @Transactional(readOnly = true)
    public ReceiptResponse getReceipt(Long entryId) {
        ExpenseEntry entry = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        requireOwner(entry.getClaim());
        return ExpenseDtoMapper.toResponse(receipts.findByExpenseEntry_Id(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Receipt for expense entry", entryId)));
    }

    @Transactional
    public ReceiptContent downloadReceipt(Long entryId) {
        ExpenseEntry entry = entries.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expense entry", entryId));
        Receipt receipt = receipts.findByExpenseEntry_Id(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Receipt for expense entry", entryId));
        authorizeReceiptRead(entry.getClaim());
        byte[] content;
        try (InputStream input = receiptStorage.open(receipt.getStorageKey())) {
            content = input.readNBytes(5 * 1024 * 1024 + 1);
        } catch (IOException exception) {
            throw new ResourceNotFoundException("Receipt content", receipt.getId());
        }
        if (content.length == 0 || content.length > 5 * 1024 * 1024
                || content.length != receipt.getSizeBytes()
                || !receipt.getDetectedMime().equals(ReceiptFileValidator.detectMime(content)))
            throw new ResourceNotFoundException("Receipt content", receipt.getId());
        audit.recordCurrentActor("RECEIPT_DOWNLOADED", "receipt", receipt.getId(), null, null,
                details("operation", "DOWNLOAD", "expenseEntryId", entryId.toString()), null);
        return new ReceiptContent(receipt.getOriginalName(), receipt.getDetectedMime(), content);
    }

    private void authorizeReceiptRead(ExpenseClaim claim) {
        Long actorId = security.requireActorId();
        if (actorId.equals(claim.getTravelRequest().getEmployee().getId())) return;
        try {
            security.requireFinanceOperator();
            if (DRAFT.equals(claim.getStatus()))
                throw new UnauthorizedOperationException("Finance cannot access receipts for draft claims");
            return;
        } catch (UnauthorizedOperationException ignored) { }
        try {
            security.requireAdministrator();
            return;
        } catch (UnauthorizedOperationException ignored) { }
        throw new UnauthorizedOperationException("Receipt is not accessible to the current actor");
    }

    @Transactional
    public ExpenseClaimSubmissionResult submitClaim(Long claimId) {
        ExpenseClaim claim = lockClaim(claimId);
        requireOwner(claim);
        requireDraft(claim);
        if (!entries.existsByClaim_Id(claimId)) throw new BusinessRuleException("At least one valid expense entry is required before submission");
        ExpensePolicyEvaluationService.EvaluationResult policyResult = policyEvaluations.evaluateForSubmission(claim);
        if (policyResult.blocked()) return new ExpenseClaimSubmissionResult(null, policyResult.response(), true);
        LocalDateTime now = LocalDateTime.now();
        String previous = claim.getStatus();
        if (claim.getFirstSubmittedAt() == null) claim.setFirstSubmittedAt(now);
        claim.setSubmittedAt(now);
        claim.setStatus(PENDING_FINANCE_REVIEW);
        audit.recordCurrentActor("EXPENSE_CLAIM_SUBMITTED", "expense_claim", claimId, previous, PENDING_FINANCE_REVIEW,
                details("action", "SUBMIT", "policyEvaluationId", policyResult.evaluation().getId().toString()), null);
        ExpenseClaimResponse base = ExpenseDtoMapper.toResponse(claim);
        ExpenseClaimResponse response = new ExpenseClaimResponse(base.id(), base.travelRequestId(), base.status(), base.totalAmount(),
                base.currency(), base.version(), base.firstSubmittedAt(), base.submittedAt(), base.approvedAt(), base.decisionActorId(),
                base.decisionAt(), base.decisionReason(), policyResult.response());
        return new ExpenseClaimSubmissionResult(response, policyResult.response(), false);
    }

    @Transactional
    public ExpenseClaimResponse reopenRejectedClaim(Long claimId) {
        ExpenseClaim claim = lockClaim(claimId);
        requireOwner(claim);
        if (!REJECTED.equals(claim.getStatus())) throw new BusinessRuleException("Only a rejected claim can be reopened");
        String reason = claim.getDecisionReason();
        claim.setStatus(DRAFT);
        claim.setSubmittedAt(null);
        audit.recordCurrentActor("EXPENSE_CLAIM_REOPENED", "expense_claim", claimId, REJECTED, DRAFT,
                details("action", "REOPEN", "reason", reason == null ? "" : reason), null);
        return ExpenseDtoMapper.toResponse(claim);
    }

    @Transactional(readOnly = true)
    public Page<ExpenseClaimResponse> financeQueue(Pageable pageable) {
        security.requireFinanceOperator();
        return claims.findByStatusOrderBySubmittedAtAsc(PENDING_FINANCE_REVIEW, pageable).map(ExpenseDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ExpenseClaimReviewResponse financeClaimDetails(Long claimId) {
        security.requireFinanceOperator();
        ExpenseClaim claim = findClaim(claimId);
        if (DRAFT.equals(claim.getStatus())) throw new ResourceNotFoundException("Finance-visible expense claim", claimId);
        return review(claim);
    }

    @Transactional(readOnly = true)
    public ExpenseClaimReviewResponse adminClaimDetails(Long claimId) {
        security.requireAdministrator();
        return review(findClaim(claimId));
    }

    @Transactional
    public ExpenseClaimResponse decide(Long claimId, ExpenseDecisionRequest decision) {
        security.requireFinanceOperator();
        Long actorId = security.requireActorId();
        ExpenseClaim claim = lockClaim(claimId);
        if (!PENDING_FINANCE_REVIEW.equals(claim.getStatus()))
            throw new BusinessRuleException("Expense claim is not awaiting Finance review");
        String action = decision.decision();
        if (!"APPROVE".equals(action) && !"REJECT".equals(action))
            throw new BusinessRuleException("Decision must be APPROVE or REJECT");
        String reason = decision.reason() == null ? null : decision.reason().trim();
        if ("REJECT".equals(action) && (reason == null || reason.isBlank()))
            throw new BusinessRuleException("A reason is required when rejecting an expense claim");
        ExpenseClaimPolicyEvaluation latestEvaluation = policyEvaluations.latestEvaluation(claimId);
        if ("APPROVE".equals(action) && latestEvaluation != null) {
            if ("BLOCK".equals(latestEvaluation.getOutcome()))
                throw new BusinessRuleException("Blocking expense policy violations cannot be approved");
            long warningCount = policyEvaluations.warningCount(latestEvaluation.getId());
            if (warningCount > 0 && !Boolean.TRUE.equals(decision.acknowledgeWarnings()))
                throw new BusinessRuleException("Policy warnings must be acknowledged before approval");
            if (warningCount > 0)
                policyEvaluations.acknowledgeWarnings(claimId, latestEvaluation, decision.acknowledgementExplanation());
            else if (Boolean.TRUE.equals(decision.acknowledgeWarnings()))
                throw new BusinessRuleException("This claim has no policy warnings to acknowledge");
        }
        AppUser actor = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
        String previous = claim.getStatus();
        LocalDateTime now = LocalDateTime.now();
        claim.setStatus("APPROVE".equals(action) ? APPROVED : REJECTED);
        claim.setApprovedAt("APPROVE".equals(action) ? now : null);
        claim.setDecisionActor(actor);
        claim.setDecisionAt(now);
        claim.setDecisionReason(reason);
        String next = claim.getStatus();
        audit.recordCurrentActor("EXPENSE_CLAIM_" + ("APPROVE".equals(action) ? "APPROVED" : "REJECTED"),
                "expense_claim", claimId, previous, next, details("action", action, "reason", reason == null ? "" : reason,
                        "policyEvaluationId", latestEvaluation == null ? "" : latestEvaluation.getId().toString()), null);
        return ExpenseDtoMapper.toResponse(claim);
    }

    @Transactional
    public ReimbursementResponse recordReimbursement(Long claimId, ReimbursementCreateRequest input) {
        security.requireFinanceOperator();
        Long actorId = security.requireActorId();
        ExpenseClaim claim = lockClaim(claimId);
        if (reimbursements.findByClaim_Id(claimId).isPresent())
            throw new DuplicateResourceException("Reimbursement for claim", claimId.toString());
        if (!APPROVED.equals(claim.getStatus()) || claim.getApprovedAt() == null)
            throw new BusinessRuleException("Only an approved expense claim can be reimbursed");
        if (input.amount() == null || input.amount().signum() <= 0 || input.amount().scale() > 2 || input.amount().precision() > 15)
            throw new BusinessRuleException("Reimbursement amount must be positive and fit DECIMAL(15,2)");
        if (input.amount().compareTo(claim.getTotalAmount()) != 0)
            throw new BusinessRuleException("Reimbursement amount must equal the approved claim total");
        if (input.reference() == null || input.reference().isBlank() || input.reference().length() > 150 || input.reimbursementDate() == null)
            throw new BusinessRuleException("Reimbursement reference and date are required");
        if (input.reimbursementDate().isAfter(LocalDate.now())) throw new BusinessRuleException("Reimbursement date must not be in the future");
        AppUser actor = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Actor", actorId));
        String previous = claim.getStatus();
        Reimbursement reimbursement = reimbursements.save(Reimbursement.create(claim, input.amount(), input.reference().trim(),
                input.reimbursementDate(), actor, LocalDateTime.now()));
        claim.setStatus(REIMBURSED);
        ObjectNode detail = details("action", "REIMBURSE", "amount", input.amount().toPlainString(),
                "reference", input.reference().trim(), "reimbursementDate", input.reimbursementDate().toString());
        audit.recordCurrentActor("REIMBURSEMENT_RECORDED", "expense_claim", claimId, previous, REIMBURSED, detail, null);
        return ExpenseDtoMapper.toResponse(reimbursement);
    }

    @Transactional(readOnly = true)
    public ReimbursementResponse getReimbursement(Long claimId) {
        ExpenseClaim claim = findClaim(claimId);
        Long actorId = security.requireActorId();
        if (!actorId.equals(claim.getTravelRequest().getEmployee().getId())) security.requireFinanceOperator();
        return ExpenseDtoMapper.toResponse(reimbursements.findByClaim_Id(claimId)
                .orElseThrow(() -> new ResourceNotFoundException("Reimbursement for claim", claimId)));
    }

    @Transactional(readOnly = true)
    public Page<ReimbursementResponse> reimbursementHistory(Pageable pageable) {
        security.requireFinanceOperator();
        return reimbursements.findAllByOrderByReimbursementDateDesc(pageable).map(ExpenseDtoMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<ReimbursementResponse> reimbursementHistoryMine(Pageable pageable) {
        return reimbursements.findByClaim_TravelRequest_Employee_IdOrderByReimbursementDateDesc(security.requireActorId(), pageable)
                .map(ExpenseDtoMapper::toResponse);
    }

    private ExpenseClaimReviewResponse review(ExpenseClaim claim) {
        List<ExpenseEntry> allEntries = new ArrayList<>();
        int pageNumber = 0;
        Page<ExpenseEntry> page;
        do {
            page = entries.findByClaim_IdOrderByExpenseDateAsc(claim.getId(), PageRequest.of(pageNumber++, 500));
            allEntries.addAll(page.getContent());
        } while (page.hasNext());
        List<ExpenseEntryResponse> entryResponses = allEntries.stream().map(ExpenseDtoMapper::toResponse).toList();
        List<ReceiptResponse> receiptResponses = allEntries.stream().map(entry -> receipts.findByExpenseEntry_Id(entry.getId()).orElse(null))
                .filter(java.util.Objects::nonNull).map(ExpenseDtoMapper::toResponse).toList();
        var evaluation = evaluations.findByTravelRequest_Id(claim.getTravelRequest().getId()).map(value -> {
            List<PolicyViolationResponse> found = violations.findByEvaluation_Id(value.getId(), PageRequest.of(0, 500))
                    .map(PolicyDtoMapper::toResponse).getContent();
            return PolicyDtoMapper.toResponse(value, found);
        }).orElse(null);
        return new ExpenseClaimReviewResponse(ExpenseDtoMapper.toResponse(claim),
                TravelRequestDtoMapper.toResponse(claim.getTravelRequest()), entryResponses, receiptResponses,
                reimbursements.findByClaim_Id(claim.getId()).map(ExpenseDtoMapper::toResponse).orElse(null), evaluation,
                policyEvaluations.latestForClaim(claim.getId()));
    }

    private void recalculateTotal(ExpenseClaim claim) {
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        int pageNumber = 0;
        Page<ExpenseEntry> slice;
        do {
            slice = entries.findByClaim_IdOrderByExpenseDateAsc(claim.getId(), PageRequest.of(pageNumber++, 500));
            for (ExpenseEntry entry : slice.getContent()) total = total.add(entry.getAmount());
        } while (slice.hasNext());
        if (total.precision() > 15 || total.scale() > 2)
            throw new BusinessRuleException("Expense total exceeds the supported DECIMAL(15,2) range");
        claim.setTotalAmount(total);
    }

    private ExpenseClaim findClaim(Long claimId) {
        return claims.findById(claimId).orElseThrow(() -> new ResourceNotFoundException("Expense claim", claimId));
    }

    private ExpenseClaim lockClaim(Long claimId) {
        return claims.findByIdForUpdate(claimId).orElseThrow(() -> new ResourceNotFoundException("Expense claim", claimId));
    }

    private void requireOwner(ExpenseClaim claim) { ownedRequest(claim.getTravelRequest().getId()); }

    private TravelRequest ownedRequest(Long requestId) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        requireOwner(request, actorId);
        return request;
    }

    private static void requireOwner(TravelRequest request, Long actorId) {
        if (request.getEmployee() == null || !actorId.equals(request.getEmployee().getId()))
            throw new UnauthorizedOperationException("Travel request is not owned by the current actor");
    }

    private static void requireDraft(ExpenseClaim claim) {
        if (!DRAFT.equals(claim.getStatus())) throw new BusinessRuleException("Expense entries can only be changed while the claim is a draft");
    }

    private static void validateEntry(ExpenseEntryRequest input, TravelRequest request) {
        if (input.amount() == null || input.amount().signum() <= 0 || input.amount().scale() > 2 || input.amount().precision() > 15)
            throw new BusinessRuleException("Expense amount must be positive and fit DECIMAL(15,2)");
        if (!"INR".equals(input.currency())) throw new BusinessRuleException("Only INR expenses are supported");
        try { ExpenseEntry.Category.valueOf(input.category()); }
        catch (RuntimeException ex) { throw new BusinessRuleException("Unsupported expense category: " + input.category()); }
        if (input.expenseDate() == null || input.expenseDate().isAfter(LocalDate.now()))
            throw new BusinessRuleException("Expense date must not be in the future");
        if (input.nights() != null && input.nights() <= 0)
            throw new BusinessRuleException("STAY night count must be positive");
        if (!"STAY".equals(input.category()) && input.nights() != null)
            throw new BusinessRuleException("Night count is only valid for STAY expenses");
        if (request.getStartDate() == null || request.getEndDate() == null
                || input.expenseDate().isBefore(request.getStartDate()) || input.expenseDate().isAfter(request.getEndDate()))
            throw new BusinessRuleException("Expense date must fall within the approved travel dates");
    }

    private static ObjectNode details(String... pairs) {
        ObjectNode node = JsonNodeFactory.instance.objectNode();
        for (int i = 0; i + 1 < pairs.length; i += 2) node.put(pairs[i], pairs[i + 1]);
        return node;
    }
}
