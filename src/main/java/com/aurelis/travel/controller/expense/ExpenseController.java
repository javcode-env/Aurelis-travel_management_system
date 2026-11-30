package com.aurelis.travel.controller.expense;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.expense.ExpenseClaimCreateRequest;
import com.aurelis.travel.dto.expense.ExpenseClaimResponse;
import com.aurelis.travel.dto.expense.ExpenseEntryRequest;
import com.aurelis.travel.dto.expense.ExpenseEntryResponse;
import com.aurelis.travel.dto.expense.ReceiptResponse;
import com.aurelis.travel.dto.expense.ReceiptContent;
import com.aurelis.travel.dto.expense.ReimbursementResponse;
import com.aurelis.travel.service.expense.ExpenseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Expenses")
@SecurityRequirement(name = "bearerAuth")
public class ExpenseController {
    private final ExpenseService expenses;
    public ExpenseController(ExpenseService expenses) { this.expenses = expenses; }

    @PostMapping("/expense-claims")
    @Operation(summary = "Create an expense claim for an owned approved travel request")
    public ResponseEntity<ExpenseClaimResponse> createClaim(@Valid @RequestBody ExpenseClaimCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(expenses.createClaim(request));
    }

    @GetMapping("/expense-claims")
    @Operation(summary = "List the authenticated employee's expense claims")
    public ResponseEntity<PageResponse<ExpenseClaimResponse>> listClaims(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(expenses.listMine(pageable)));
    }

    @GetMapping("/expense-claims/{claimId}")
    @Operation(summary = "Get an owned expense claim")
    public ResponseEntity<ExpenseClaimResponse> getClaim(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.getClaim(claimId));
    }

    @PostMapping("/expense-claims/{claimId}/submit")
    @Operation(summary = "Submit an owned draft claim to Finance")
    public ResponseEntity<?> submitClaim(@PathVariable Long claimId) {
        var result = expenses.submitClaim(claimId);
        if (result.blocked()) return ResponseEntity.unprocessableEntity().body(result.evaluation());
        return ResponseEntity.ok(result.claim());
    }

    @PostMapping("/expense-claims/{claimId}/reopen")
    @Operation(summary = "Reopen an owned rejected claim for correction")
    public ResponseEntity<ExpenseClaimResponse> reopenClaim(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.reopenRejectedClaim(claimId));
    }

    @GetMapping("/travel-requests/{requestId}/expense-claim")
    @Operation(summary = "Get the expense claim for an owned travel request")
    public ResponseEntity<ExpenseClaimResponse> getClaimForRequest(@PathVariable Long requestId) {
        return ResponseEntity.ok(expenses.getClaimForRequest(requestId));
    }

    @GetMapping("/expense-claims/{claimId}/entries")
    @Operation(summary = "List entries for an owned expense claim")
    public ResponseEntity<PageResponse<ExpenseEntryResponse>> listEntries(@PathVariable Long claimId, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(expenses.listEntries(claimId, pageable)));
    }

    @PostMapping("/expense-entries")
    @Operation(summary = "Add an entry to an owned unsubmitted expense claim")
    public ResponseEntity<ExpenseEntryResponse> addEntry(@Valid @RequestBody ExpenseEntryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(expenses.addEntry(request));
    }

    @PatchMapping("/expense-entries/{entryId}")
    @Operation(summary = "Update an entry in an owned unsubmitted expense claim")
    public ResponseEntity<ExpenseEntryResponse> updateEntry(@PathVariable Long entryId, @Valid @RequestBody ExpenseEntryRequest request) {
        return ResponseEntity.ok(expenses.updateEntry(entryId, request));
    }

    @GetMapping("/expense-entries/{entryId}/receipt")
    @Operation(summary = "Get safe receipt metadata for an owned expense entry")
    public ResponseEntity<ReceiptResponse> getReceipt(@PathVariable Long entryId) {
        return ResponseEntity.ok(expenses.getReceipt(entryId));
    }

    @PostMapping(value = "/expense-entries/{entryId}/receipt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a receipt to an owned draft expense entry")
    public ResponseEntity<ReceiptResponse> uploadReceipt(@PathVariable Long entryId,
                                                         @RequestPart("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(expenses.uploadReceipt(entryId, file));
    }

    @GetMapping("/expense-entries/{entryId}/receipt/content")
    @Operation(summary = "Download an authorized receipt file")
    public ResponseEntity<byte[]> downloadReceipt(@PathVariable Long entryId) {
        ReceiptContent content = expenses.downloadReceipt(entryId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .contentLength(content.content().length)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        org.springframework.http.ContentDisposition.attachment()
                                .filename(content.originalName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(content.content());
    }

    @GetMapping("/expense-claims/{claimId}/reimbursement")
    @Operation(summary = "Get the authenticated employee's reimbursement record")
    public ResponseEntity<ReimbursementResponse> getReimbursement(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.getReimbursement(claimId));
    }

    @GetMapping("/reimbursements/mine")
    @Operation(summary = "List the authenticated employee's reimbursements")
    public ResponseEntity<PageResponse<ReimbursementResponse>> listMyReimbursements(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(expenses.reimbursementHistoryMine(pageable)));
    }
}
