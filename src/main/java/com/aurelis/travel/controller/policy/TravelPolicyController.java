package com.aurelis.travel.controller.policy;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.policy.TravelPolicyCreateRequest;
import com.aurelis.travel.dto.policy.TravelPolicyResponse;
import com.aurelis.travel.dto.policy.TravelPolicyUpdateRequest;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.service.policy.TravelPolicyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/policies")
@Tag(name = "Travel policies")
@SecurityRequirement(name = "bearerAuth")
public class TravelPolicyController {
    private final TravelPolicyService policies;
    public TravelPolicyController(TravelPolicyService policies) { this.policies = policies; }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a travel policy (ADMIN only)")
    public ResponseEntity<TravelPolicyResponse> create(@Valid @RequestBody TravelPolicyCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(policies.create(request));
    }

    @GetMapping
    @Operation(summary = "List active policies for a department or the global scope")
    public ResponseEntity<PageResponse<TravelPolicyResponse>> list(@RequestParam(required = false) Long departmentId, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(policies.findActiveForDepartment(departmentId, pageable)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an active policy within its department or global scope")
    public ResponseEntity<TravelPolicyResponse> get(@PathVariable Long id,
                                                    @RequestParam(required = false) Long departmentId) {
        int pageNumber = 0;
        Page<TravelPolicyResponse> page;
        do {
            page = policies.findActiveForDepartment(departmentId, PageRequest.of(pageNumber++, 100));
            var match = page.getContent().stream().filter(policy -> policy.id().equals(id)).findFirst();
            if (match.isPresent()) return ResponseEntity.ok(match.get());
        } while (page.hasNext());
        throw new ResourceNotFoundException("Active travel policy in requested scope", id);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a new policy revision (ADMIN only)")
    public ResponseEntity<TravelPolicyResponse> revise(@PathVariable Long id, @Valid @RequestBody TravelPolicyUpdateRequest request) {
        return ResponseEntity.ok(policies.revise(id, request));
    }
}
