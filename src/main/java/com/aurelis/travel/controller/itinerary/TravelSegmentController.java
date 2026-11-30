package com.aurelis.travel.controller.itinerary;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.itinerary.TravelSegmentRequest;
import com.aurelis.travel.dto.itinerary.TravelSegmentResponse;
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
public class TravelSegmentController {
    private final ItineraryService itinerary;
    public TravelSegmentController(ItineraryService itinerary) { this.itinerary = itinerary; }

    @PostMapping("/travel-requests/{requestId}/segments")
    @Operation(summary = "Add a segment to an owned travel request")
    public ResponseEntity<TravelSegmentResponse> add(@PathVariable Long requestId, @Valid @RequestBody TravelSegmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(itinerary.addSegment(requestId, request));
    }

    @GetMapping("/travel-requests/{requestId}/segments")
    @Operation(summary = "List segments for an owned travel request")
    public ResponseEntity<PageResponse<TravelSegmentResponse>> list(@PathVariable Long requestId, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(itinerary.listSegments(requestId, pageable)));
    }

    @PatchMapping("/travel-segments/{segmentId}")
    @Operation(summary = "Update a segment belonging to an owned travel request")
    public ResponseEntity<TravelSegmentResponse> update(@PathVariable Long segmentId, @Valid @RequestBody TravelSegmentRequest request) {
        return ResponseEntity.ok(itinerary.updateSegment(segmentId, request));
    }
}
