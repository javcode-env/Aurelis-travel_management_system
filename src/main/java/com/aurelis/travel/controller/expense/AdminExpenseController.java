package com.aurelis.travel.controller.expense;

import com.aurelis.travel.dto.expense.ExpenseClaimReviewResponse;
import com.aurelis.travel.service.expense.ExpenseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/expense-claims")
@Tag(name = "Expense oversight")
@SecurityRequirement(name = "bearerAuth")
public class AdminExpenseController {
    private final ExpenseService expenses;
    public AdminExpenseController(ExpenseService expenses) { this.expenses = expenses; }

    @GetMapping("/{claimId}")
    @Operation(summary = "Read an expense claim for administrative oversight")
    public ResponseEntity<ExpenseClaimReviewResponse> getClaim(@PathVariable Long claimId) {
        return ResponseEntity.ok(expenses.adminClaimDetails(claimId));
    }
}
