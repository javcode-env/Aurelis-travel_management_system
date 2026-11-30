package com.aurelis.travel.service.itinerary;

import com.aurelis.travel.dto.itinerary.*;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.ItineraryDtoMapper;
import com.aurelis.travel.repository.StayRepository;
import com.aurelis.travel.repository.TravelRequestRepository;
import com.aurelis.travel.repository.TravelSegmentRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class ItineraryService {
    private final TravelSegmentRepository segments;
    private final StayRepository stays;
    private final TravelRequestRepository requests;
    private final ServiceSecurityContext security;
    private final AuditService audit;

    public ItineraryService(TravelSegmentRepository segments, StayRepository stays, TravelRequestRepository requests,
                            ServiceSecurityContext security, AuditService audit) {
        this.segments = segments; this.stays = stays; this.requests = requests; this.security = security; this.audit = audit;
    }

    @Transactional
    public TravelSegmentResponse addSegment(Long requestId, TravelSegmentRequest input) {
        TravelRequest request = ownedRequestForUpdate(requestId);
        requireDraft(request);
        validateSegment(input);
        TravelSegment.Mode mode;
        try { mode = TravelSegment.Mode.valueOf(input.mode()); }
        catch (IllegalArgumentException ex) { throw new BusinessRuleException("Unsupported travel mode: " + input.mode()); }
        ensureNoSegmentOverlap(requestId, null, input.departureUtc(), input.arrivalUtc());
        TravelSegment saved = segments.save(TravelSegment.create(request, mode, input.origin().trim(),
                input.destination().trim(), input.departureUtc(), input.arrivalUtc(), input.bookingReference(), LocalDateTime.now()));
        audit.recordCurrentActor("TRAVEL_SEGMENT_ADDED", "travel_request", requestId, null, null, null, null);
        return ItineraryDtoMapper.toResponse(saved);
    }

    @Transactional
    public TravelSegmentResponse updateSegment(Long segmentId, TravelSegmentRequest input) {
        TravelSegment segment = segments.findById(segmentId).orElseThrow(() -> new ResourceNotFoundException("Travel segment", segmentId));
        requireDraft(ownedRequestForUpdate(segment.getTravelRequest().getId()));
        if (!segment.isActive()) throw new ResourceNotFoundException("Active travel segment", segmentId);
        validateSegment(input);
        ensureNoSegmentOverlap(segment.getTravelRequest().getId(), segmentId, input.departureUtc(), input.arrivalUtc());
        try { segment.setMode(TravelSegment.Mode.valueOf(input.mode())); }
        catch (IllegalArgumentException ex) { throw new BusinessRuleException("Unsupported travel mode: " + input.mode()); }
        segment.setOrigin(input.origin().trim()); segment.setDestination(input.destination().trim());
        segment.setDepartureUtc(input.departureUtc()); segment.setArrivalUtc(input.arrivalUtc());
        segment.setBookingReference(input.bookingReference()); segment.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("TRAVEL_SEGMENT_UPDATED", "travel_segment", segmentId, null, null, null, null);
        return ItineraryDtoMapper.toResponse(segment);
    }

    @Transactional(readOnly = true)
    public Page<TravelSegmentResponse> listSegments(Long requestId, Pageable pageable) {
        ownedRequest(requestId);
        return segments.findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(requestId, pageable).map(ItineraryDtoMapper::toResponse);
    }

    @Transactional
    public StayResponse addStay(Long requestId, StayRequest input) {
        TravelRequest request = ownedRequestForUpdate(requestId);
        requireDraft(request);
        validateStay(input);
        ensureNoStayOverlap(requestId, null, input.checkinUtc(), input.checkoutUtc());
        Stay saved = stays.save(Stay.create(request, input.propertyName().trim(), input.address().trim(),
                input.checkinUtc(), input.checkoutUtc(), LocalDateTime.now()));
        audit.recordCurrentActor("STAY_ADDED", "travel_request", requestId, null, null, null, null);
        return ItineraryDtoMapper.toResponse(saved);
    }

    @Transactional
    public StayResponse updateStay(Long stayId, StayRequest input) {
        Stay stay = stays.findById(stayId).orElseThrow(() -> new ResourceNotFoundException("Stay", stayId));
        requireDraft(ownedRequestForUpdate(stay.getTravelRequest().getId()));
        if (!stay.isActive()) throw new ResourceNotFoundException("Active stay", stayId);
        validateStay(input);
        ensureNoStayOverlap(stay.getTravelRequest().getId(), stayId, input.checkinUtc(), input.checkoutUtc());
        stay.setPropertyName(input.propertyName().trim()); stay.setAddress(input.address().trim());
        stay.setCheckinUtc(input.checkinUtc()); stay.setCheckoutUtc(input.checkoutUtc()); stay.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("STAY_UPDATED", "stay", stayId, null, null, null, null);
        return ItineraryDtoMapper.toResponse(stay);
    }

    @Transactional(readOnly = true)
    public Page<StayResponse> listStays(Long requestId, Pageable pageable) {
        ownedRequest(requestId);
        return stays.findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(requestId, pageable).map(ItineraryDtoMapper::toResponse);
    }

    private TravelRequest ownedRequest(Long requestId) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findById(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        if (request.getEmployee() == null || !actorId.equals(request.getEmployee().getId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel request is not owned by the current actor");
        return request;
    }
    private TravelRequest ownedRequestForUpdate(Long requestId) {
        Long actorId = security.requireActorId();
        TravelRequest request = requests.findByIdForUpdate(requestId).orElseThrow(() -> new ResourceNotFoundException("Travel request", requestId));
        if (request.getEmployee() == null || !actorId.equals(request.getEmployee().getId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Travel request is not owned by the current actor");
        return request;
    }
    private static void requireDraft(TravelRequest request) {
        if (!"DRAFT".equals(request.getStatus()) || request.getSubmittedAt() != null)
            throw new BusinessRuleException("Submitted travel itinerary cannot be changed directly; create an amendment instead");
    }
    private static void validateSegment(TravelSegmentRequest input) {
        if (input.mode() == null || input.origin() == null || input.destination() == null || input.departureUtc() == null
                || input.arrivalUtc() == null || !input.arrivalUtc().isAfter(input.departureUtc()))
            throw new BusinessRuleException("Travel segment details or departure/arrival ordering are invalid");
    }
    private static void validateStay(StayRequest input) {
        if (input.checkinUtc() == null || input.checkoutUtc() == null || !input.checkoutUtc().isAfter(input.checkinUtc()))
            throw new BusinessRuleException("Stay checkout must be after check-in");
    }
    private void ensureNoSegmentOverlap(Long requestId, Long excludeId, LocalDateTime departure, LocalDateTime arrival) {
        int page = 0; Page<TravelSegment> result;
        do {
            result = segments.findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(requestId, PageRequest.of(page++, 500));
            for (TravelSegment existing : result.getContent()) {
                if (existing.getId().equals(excludeId)) continue;
                if (departure.isBefore(existing.getArrivalUtc()) && existing.getDepartureUtc().isBefore(arrival))
                    throw new BusinessRuleException("Travel segments for the same request cannot overlap");
            }
        } while (result.hasNext());
    }
    private void ensureNoStayOverlap(Long requestId, Long excludeId, LocalDateTime checkin, LocalDateTime checkout) {
        int page = 0; Page<Stay> result;
        do {
            result = stays.findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(requestId, PageRequest.of(page++, 500));
            for (Stay existing : result.getContent()) {
                if (existing.getId().equals(excludeId)) continue;
                if (checkin.isBefore(existing.getCheckoutUtc()) && existing.getCheckinUtc().isBefore(checkout))
                    throw new BusinessRuleException("Accommodation stays for the same request cannot overlap");
            }
        } while (result.hasNext());
    }
}
