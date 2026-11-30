package com.aurelis.travel.controller.workflow;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.travel.TravelRequestResponse;
import com.aurelis.travel.dto.workflow.ApprovalDecisionRequest;
import com.aurelis.travel.dto.workflow.ApprovalStepResponse;
import com.aurelis.travel.dto.workflow.ApprovalReviewResponse;
import com.aurelis.travel.service.workflow.ApprovalService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/approvals")
@Tag(name = "Approvals")
@SecurityRequirement(name = "bearerAuth")
public class ApprovalController {
    private final ApprovalService approvals;
    public ApprovalController(ApprovalService approvals) { this.approvals = approvals; }

    @GetMapping("/manager/queue")
    public ResponseEntity<PageResponse<TravelRequestResponse>> managerQueue(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(approvals.managerQueue(pageable)));
    }

    @GetMapping("/manager/requests/{requestId}")
    public ResponseEntity<TravelRequestResponse> managerDetails(@PathVariable Long requestId) {
        return ResponseEntity.ok(approvals.managerDetails(requestId));
    }

    @PostMapping("/manager/requests/{requestId}/decision")
    public ResponseEntity<ApprovalStepResponse> managerDecision(@PathVariable Long requestId, @Valid @RequestBody ApprovalDecisionRequest decision) {
        return ResponseEntity.ok(approvals.managerDecision(requestId, decision));
    }

    @GetMapping("/manager/history")
    public ResponseEntity<PageResponse<ApprovalStepResponse>> managerHistory(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(approvals.history("MANAGER", pageable)));
    }

    @GetMapping("/admin/queue")
    public ResponseEntity<PageResponse<TravelRequestResponse>> adminQueue(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(approvals.adminQueue(pageable)));
    }

    @GetMapping("/admin/requests/{requestId}")
    public ResponseEntity<ApprovalReviewResponse> adminDetails(@PathVariable Long requestId) {
        return ResponseEntity.ok(approvals.adminDetails(requestId));
    }

    @PostMapping("/admin/requests/{requestId}/decision")
    public ResponseEntity<ApprovalStepResponse> adminDecision(@PathVariable Long requestId, @Valid @RequestBody ApprovalDecisionRequest decision) {
        return ResponseEntity.ok(approvals.adminDecision(requestId, decision));
    }

    @GetMapping("/admin/history")
    public ResponseEntity<PageResponse<ApprovalStepResponse>> adminHistory(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(approvals.history("ADMIN", pageable)));
    }
}
