package com.aurelis.travel.controller.travel;
import com.aurelis.travel.dto.travel.*; import com.aurelis.travel.service.travel.TravelAmendmentService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement; import jakarta.validation.Valid;
import org.springframework.http.*; import org.springframework.security.access.prepost.PreAuthorize; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1") @SecurityRequirement(name="bearerAuth")
public class TravelAmendmentController {
 private final TravelAmendmentService service; public TravelAmendmentController(TravelAmendmentService s){service=s;}
 @PostMapping("/travel-requests/{requestId}/amendments") @PreAuthorize("hasRole('EMPLOYEE')")
 public ResponseEntity<TravelAmendmentResponse> create(@PathVariable Long requestId,@Valid @RequestBody TravelAmendmentCreateRequest input){return ResponseEntity.status(HttpStatus.CREATED).body(service.create(requestId,input));}
 @GetMapping("/travel-requests/{requestId}/amendments") @PreAuthorize("hasRole('EMPLOYEE')")
 public ResponseEntity<?> list(@PathVariable Long requestId){return ResponseEntity.ok(service.list(requestId));}
 @GetMapping("/travel-requests/{requestId}/itinerary/versions")
 public ResponseEntity<?> itineraryHistory(@PathVariable Long requestId){return ResponseEntity.ok(service.itineraryHistory(requestId));}
 @GetMapping("/travel-amendments/{id}") public ResponseEntity<TravelAmendmentResponse> get(@PathVariable Long id){return ResponseEntity.ok(service.get(id));}
 @PatchMapping("/travel-amendments/{id}") @PreAuthorize("hasRole('EMPLOYEE')")
 public ResponseEntity<TravelAmendmentResponse> update(@PathVariable Long id,@Valid @RequestBody TravelAmendmentUpdateRequest input){return ResponseEntity.ok(service.update(id,input));}
 @PostMapping("/travel-amendments/{id}/submit") @PreAuthorize("hasRole('EMPLOYEE')")
 public ResponseEntity<TravelAmendmentResponse> submit(@PathVariable Long id){return ResponseEntity.ok(service.submit(id));}
 @PostMapping("/travel-amendments/{id}/cancel") @PreAuthorize("hasRole('EMPLOYEE')")
 public ResponseEntity<TravelAmendmentResponse> cancel(@PathVariable Long id){return ResponseEntity.ok(service.cancel(id));}
 @GetMapping("/approvals/manager/amendments/queue") @PreAuthorize("hasRole('MANAGER')")
 public ResponseEntity<?> managerQueue(){return ResponseEntity.ok(java.util.Map.of("items",service.managerQueue()));}
 @PostMapping("/approvals/manager/amendments/{id}/decision") @PreAuthorize("hasRole('MANAGER')")
 public ResponseEntity<TravelAmendmentResponse> managerDecision(@PathVariable Long id,@Valid @RequestBody TravelAmendmentDecisionRequest input){return ResponseEntity.ok(service.managerDecision(id,input));}
 @GetMapping("/approvals/admin/amendments/queue") @PreAuthorize("hasRole('ADMIN')")
 public ResponseEntity<?> adminQueue(){return ResponseEntity.ok(java.util.Map.of("items",service.adminQueue()));}
 @PostMapping("/approvals/admin/amendments/{id}/decision") @PreAuthorize("hasRole('ADMIN')")
 public ResponseEntity<TravelAmendmentResponse> adminDecision(@PathVariable Long id,@Valid @RequestBody TravelAmendmentDecisionRequest input){return ResponseEntity.ok(service.adminDecision(id,input));}
}
