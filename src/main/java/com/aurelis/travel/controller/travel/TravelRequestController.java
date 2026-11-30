package com.aurelis.travel.controller.travel;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.travel.*;
import com.aurelis.travel.dto.workflow.ApprovalStepResponse;
import com.aurelis.travel.service.travel.TravelRequestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/travel-requests")
@Tag(name = "Travel requests")
@SecurityRequirement(name = "bearerAuth")
public class TravelRequestController {
    private final TravelRequestService travelRequests;
    public TravelRequestController(TravelRequestService travelRequests) { this.travelRequests = travelRequests; }

    @PostMapping
    @Operation(summary = "Create a draft travel request")
    public ResponseEntity<TravelRequestResponse> create(@Valid @RequestBody TravelRequestCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(travelRequests.create(request));
    }

    @GetMapping
    @Operation(summary = "List the authenticated employee's travel requests")
    public ResponseEntity<PageResponse<TravelRequestSummaryResponse>> list(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(travelRequests.listMine(pageable)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an owned travel request")
    public ResponseEntity<TravelRequestResponse> get(@PathVariable Long id) { return ResponseEntity.ok(travelRequests.get(id)); }

    @PatchMapping("/{id}")
    @Operation(summary = "Update an eligible draft travel request")
    public ResponseEntity<TravelRequestResponse> update(@PathVariable Long id, @Valid @RequestBody TravelRequestUpdateRequest request) {
        return ResponseEntity.ok(travelRequests.updateDraft(id, request));
    }

    @PostMapping("/{id}/submit")
    @Operation(summary = "Submit an owned draft travel request")
    public ResponseEntity<TravelRequestResponse> submit(@PathVariable Long id) { return ResponseEntity.ok(travelRequests.submit(id)); }

    @GetMapping("/{id}/approval-steps")
    @Operation(summary = "View approval steps for an owned travel request")
    public ResponseEntity<PageResponse<ApprovalStepResponse>> approvalSteps(@PathVariable Long id, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(travelRequests.approvalStatus(id, pageable)));
    }
}
