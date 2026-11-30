package com.aurelis.travel.controller.expensepolicy;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.expensepolicy.*;
import com.aurelis.travel.service.expensepolicy.ExpensePolicyManagementService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/expense-policies")
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
public class AdminExpensePolicyController {
    private final ExpensePolicyManagementService policies;
    public AdminExpensePolicyController(ExpensePolicyManagementService policies) { this.policies = policies; }

    @PostMapping
    public ResponseEntity<ExpensePolicyResponse> create(@Valid @RequestBody ExpensePolicyCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(policies.create(request));
    }
    @GetMapping
    public ResponseEntity<PageResponse<ExpensePolicyResponse>> list(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(policies.list(pageable)));
    }
    @GetMapping("/{policyId}")
    public ResponseEntity<ExpensePolicyResponse> get(@PathVariable Long policyId) {
        return ResponseEntity.ok(policies.get(policyId));
    }
    @PatchMapping("/{policyId}")
    public ResponseEntity<ExpensePolicyResponse> update(@PathVariable Long policyId,
            @Valid @RequestBody ExpensePolicyUpdateRequest request) {
        return ResponseEntity.ok(policies.update(policyId, request));
    }
    @GetMapping("/{policyId}/versions")
    public ResponseEntity<List<ExpensePolicyVersionResponse>> history(@PathVariable Long policyId) {
        return ResponseEntity.ok(policies.history(policyId));
    }
    @PostMapping("/{policyId}/versions")
    public ResponseEntity<ExpensePolicyVersionResponse> createVersion(@PathVariable Long policyId,
            @Valid @RequestBody ExpensePolicyVersionCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(policies.createVersion(policyId, request));
    }
    @PatchMapping("/{policyId}/versions/{versionId}")
    public ResponseEntity<ExpensePolicyVersionResponse> updateVersion(@PathVariable Long policyId, @PathVariable Long versionId,
            @Valid @RequestBody ExpensePolicyVersionUpdateRequest request) {
        return ResponseEntity.ok(policies.updateVersion(policyId, versionId, request));
    }
    @PostMapping("/{policyId}/versions/{versionId}/activate")
    public ResponseEntity<ExpensePolicyVersionResponse> activate(@PathVariable Long policyId, @PathVariable Long versionId) {
        return ResponseEntity.ok(policies.activateVersion(policyId, versionId));
    }
    @PostMapping("/{policyId}/versions/{versionId}/deactivate")
    public ResponseEntity<ExpensePolicyVersionResponse> deactivate(@PathVariable Long policyId, @PathVariable Long versionId) {
        return ResponseEntity.ok(policies.deactivateVersion(policyId, versionId));
    }
}
