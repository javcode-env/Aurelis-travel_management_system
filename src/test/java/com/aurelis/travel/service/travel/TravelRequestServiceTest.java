package com.aurelis.travel.service.travel;

import com.aurelis.travel.dto.travel.TravelRequestUpdateRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.TravelRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.repository.ApprovalStepRepository;
import com.aurelis.travel.repository.TravelRequestRepository;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TravelRequestServiceTest {
    @Test
    void updatesOwnedDraftAndRejectsEditsAfterSubmission() {
        TravelRequestRepository repository = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        TravelRequest request = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        when(security.requireActorId()).thenReturn(5L);
        when(repository.findByIdForUpdate(9L)).thenReturn(Optional.of(request));
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(5L);
        when(request.getSubmittedAt()).thenReturn(null);
        when(request.getStatus()).thenReturn("DRAFT");
        when(request.getStartDate()).thenReturn(LocalDate.of(2027, 1, 2));
        when(request.getEndDate()).thenReturn(LocalDate.of(2027, 1, 3));

        var service = new TravelRequestService(repository, mock(ApprovalStepRepository.class), security, mock(AuditService.class), mock(AppUserRepository.class), mock(RoleRepository.class));
        assertDoesNotThrow(() -> service.updateDraft(9L,
                new TravelRequestUpdateRequest("Delhi", null, null, null, null, null, null, null)));
        verify(request).setDestination("Delhi");

        when(request.getSubmittedAt()).thenReturn(java.time.LocalDateTime.now());
        assertThrows(BusinessRuleException.class, () -> service.updateDraft(9L,
                new TravelRequestUpdateRequest("Mumbai", null, null, null, null, null, null, null)));
    }

    @Test
    void rejectsAccessWhenRequestBelongsToAnotherEmployee() {
        TravelRequestRepository repository = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        TravelRequest request = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        when(security.requireActorId()).thenReturn(1L);
        when(repository.findById(7L)).thenReturn(Optional.of(request));
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(2L);

        assertThrows(UnauthorizedOperationException.class, () -> new TravelRequestService(repository,
                mock(ApprovalStepRepository.class), security, mock(AuditService.class), mock(AppUserRepository.class), mock(RoleRepository.class)).get(7L));
    }
}
