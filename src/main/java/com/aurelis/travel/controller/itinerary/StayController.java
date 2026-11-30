package com.aurelis.travel.controller.itinerary;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.itinerary.StayRequest;
import com.aurelis.travel.dto.itinerary.StayResponse;
import com.aurelis.travel.service.itinerary.ItineraryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Itinerary")
@SecurityRequirement(name = "bearerAuth")
public class StayController {
    private final ItineraryService itinerary;
    public StayController(ItineraryService itinerary) { this.itinerary = itinerary; }

    @PostMapping("/travel-requests/{requestId}/stays")
    @Operation(summary = "Add a stay to an owned travel request")
    public ResponseEntity<StayResponse> add(@PathVariable Long requestId, @Valid @RequestBody StayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(itinerary.addStay(requestId, request));
    }

    @GetMapping("/travel-requests/{requestId}/stays")
    @Operation(summary = "List stays for an owned travel request")
    public ResponseEntity<PageResponse<StayResponse>> list(@PathVariable Long requestId, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(itinerary.listStays(requestId, pageable)));
    }

    @PatchMapping("/stays/{stayId}")
    @Operation(summary = "Update a stay belonging to an owned travel request")
    public ResponseEntity<StayResponse> update(@PathVariable Long stayId, @Valid @RequestBody StayRequest request) {
        return ResponseEntity.ok(itinerary.updateStay(stayId, request));
    }
}
