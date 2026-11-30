package com.aurelis.travel.controller.expensepolicy;

import com.aurelis.travel.dto.expensepolicy.ApplicableExpensePolicyResponse;
import com.aurelis.travel.dto.expensepolicy.ExpensePolicyEvaluationResponse;
import com.aurelis.travel.service.expensepolicy.ExpensePolicyEvaluationService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@SecurityRequirement(name = "bearerAuth")
public class ExpensePolicyEvaluationController {
    private final ExpensePolicyEvaluationService evaluations;
    public ExpensePolicyEvaluationController(ExpensePolicyEvaluationService evaluations) { this.evaluations = evaluations; }

    @GetMapping("/expense-policies/applicable")
    public ResponseEntity<ApplicableExpensePolicyResponse> applicable(@RequestParam("travelRequestId") Long travelRequestId) {
        return ResponseEntity.ok(evaluations.applicableForTravelRequest(travelRequestId));
    }

    @PostMapping("/expense-claims/{claimId}/policy-evaluation/preview")
    public ResponseEntity<ExpensePolicyEvaluationResponse> preview(@PathVariable Long claimId) {
        return ResponseEntity.ok(evaluations.preview(claimId));
    }
}
