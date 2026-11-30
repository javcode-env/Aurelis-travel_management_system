package com.aurelis.travel.service.itinerary;

import com.aurelis.travel.dto.itinerary.StayRequest;
import com.aurelis.travel.dto.itinerary.TravelSegmentRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.TravelRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.repository.StayRepository;
import com.aurelis.travel.repository.TravelRequestRepository;
import com.aurelis.travel.repository.TravelSegmentRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ItineraryServiceTest {
    @Test
    void rejectsInvalidSegmentModeAndTimeOrdering() {
        var request = ownedRequest();
        var segments = mock(TravelSegmentRepository.class);
        var service = new ItineraryService(segments, mock(StayRepository.class), request.repository,
                request.security, mock(AuditService.class));
        var invalidMode = new TravelSegmentRequest("WALK", "A", "B", LocalDateTime.now(), LocalDateTime.now().plusHours(1), null);
        assertThrows(BusinessRuleException.class, () -> service.addSegment(7L, invalidMode));
        var invalidTime = new TravelSegmentRequest("FLIGHT", "A", "B", LocalDateTime.now(), LocalDateTime.now(), null);
        assertThrows(BusinessRuleException.class, () -> service.addSegment(7L, invalidTime));
        verifyNoInteractions(segments);
    }

    @Test
    void rejectsStayCheckoutNotAfterCheckin() {
        var request = ownedRequest();
        var stays = mock(StayRepository.class);
        var service = new ItineraryService(mock(TravelSegmentRepository.class), stays, request.repository,
                request.security, mock(AuditService.class));
        LocalDateTime checkin = LocalDateTime.of(2027, 1, 1, 12, 0);
        assertThrows(BusinessRuleException.class, () -> service.addStay(7L,
                new StayRequest("Hotel", "Address", checkin, checkin)));
        verifyNoInteractions(stays);
    }

    private static OwnedRequest ownedRequest() {
        TravelRequestRepository repository = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        TravelRequest request = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        when(security.requireActorId()).thenReturn(3L);
        when(repository.findByIdForUpdate(7L)).thenReturn(Optional.of(request));
        when(request.getStatus()).thenReturn("DRAFT");
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(3L);
        return new OwnedRequest(repository, security);
    }
    private record OwnedRequest(TravelRequestRepository repository, ServiceSecurityContext security) { }
}
