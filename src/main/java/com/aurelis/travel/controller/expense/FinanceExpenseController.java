package com.aurelis.travel.controller.expense;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.audit.AuditEventResponse;
import com.aurelis.travel.dto.expense.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.expense.ExpenseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/finance")
@Tag(name = "Finance expenses")
@SecurityRequirement(name = "bearerAuth")
public class FinanceExpenseController {
    private final ExpenseService expenses;
    private final AuditService audit;

    public FinanceExpenseController(ExpenseService expenses, AuditService audit) {
        this.expenses = expenses;
        this.audit = audit;
    }

    @GetMapping("/expense-claims")
    @Operation(summary = "List claims awaiting Finance review")
    public ResponseEntity<PageResponse<ExpenseClaimResponse>> queue(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(expenses.financeQueue(pageable)));
    }

    @GetMapping("/expense-claims/{claimId}")
    @Operation(summary = "Review a claim, its entries, receipts and available travel-policy snapshot")
    public ResponseEntity<ExpenseClaimReviewResponse> getClaim(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.financeClaimDetails(claimId));
    }

    @PostMapping("/expense-claims/{claimId}/decision")
    @Operation(summary = "Approve or reject a claim as Finance")
    public ResponseEntity<ExpenseClaimResponse> decide(@PathVariable Long claimId,
                                                        @Valid @RequestBody ExpenseDecisionRequest request) {
        return ResponseEntity.ok(expenses.decide(claimId, request));
    }

    @GetMapping("/expense-decisions")
    @Operation(summary = "View Finance expense decision history")
    public ResponseEntity<PageResponse<AuditEventResponse>> decisions(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(audit.financeExpenseDecisionHistory(pageable)));
    }

    @PostMapping("/expense-claims/{claimId}/reimbursement")
    @Operation(summary = "Record one full reimbursement for an approved claim")
    public ResponseEntity<ReimbursementResponse> reimburse(@PathVariable Long claimId,
                                                            @Valid @RequestBody ReimbursementCreateRequest request) {
        return ResponseEntity.ok(expenses.recordReimbursement(claimId, request));
    }

    @GetMapping("/reimbursements")
    @Operation(summary = "List reimbursement records as Finance")
    public ResponseEntity<PageResponse<ReimbursementResponse>> reimbursements(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(expenses.reimbursementHistory(pageable)));
    }

    @GetMapping("/expense-claims/{claimId}/reimbursement")
    @Operation(summary = "View a claim's reimbursement record as Finance")
    public ResponseEntity<ReimbursementResponse> reimbursement(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.getReimbursement(claimId));
    }
}
