package com.aurelis.travel.controller.audit;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.audit.AuditEventResponse;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.service.audit.AuditService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit")
@Tag(name = "Audit")
@SecurityRequirement(name = "bearerAuth")
public class AuditController {
    private final AuditService audit;
    public AuditController(AuditService audit) { this.audit = audit; }

    @GetMapping
    @Operation(summary = "Read an entity timeline as ADMIN or the current actor's audit timeline")
    public ResponseEntity<PageResponse<AuditEventResponse>> list(
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) Long entityId,
            @RequestParam(required = false) Long actorId,
            Pageable pageable) {
        if (actorId != null && (entityType != null || entityId != null))
            throw new BusinessRuleException("Specify actorId or entityType/entityId, not both");
        if (actorId != null) return ResponseEntity.ok(PageResponse.from(audit.actorTimeline(actorId, pageable)));
        if (entityType == null || entityId == null) throw new BusinessRuleException("entityType and entityId are required for entity timelines");
        return ResponseEntity.ok(PageResponse.from(audit.timeline(entityType, entityId, pageable)));
    }
}
