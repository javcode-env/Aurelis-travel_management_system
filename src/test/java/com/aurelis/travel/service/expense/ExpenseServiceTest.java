package com.aurelis.travel.service.expense;

import com.aurelis.travel.dto.expense.ExpenseEntryRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.ExpenseClaim;
import com.aurelis.travel.entity.TravelRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.expense.storage.ReceiptFileValidator;
import com.aurelis.travel.service.expense.storage.ReceiptStorageService;
import com.aurelis.travel.service.expensepolicy.ExpensePolicyEvaluationService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class ExpenseServiceTest {
    @Test
    void rejectsNonpositiveAmountBeforeSavingEntry() {
        ExpenseClaimRepository claims = mock(ExpenseClaimRepository.class);
        ExpenseEntryRepository entries = mock(ExpenseEntryRepository.class);
        ReimbursementRepository reimbursements = mock(ReimbursementRepository.class);
        TravelRequestRepository requests = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        ExpenseClaim claim = mock(ExpenseClaim.class);
        TravelRequest travelRequest = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        when(claims.findById(8L)).thenReturn(Optional.of(claim));
        when(claims.findByIdForUpdate(8L)).thenReturn(Optional.of(claim));
        when(claim.getStatus()).thenReturn("DRAFT");
        when(claim.getTravelRequest()).thenReturn(travelRequest);
        when(travelRequest.getId()).thenReturn(9L);
        when(travelRequest.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(4L);
        when(security.requireActorId()).thenReturn(4L);
        when(requests.findById(9L)).thenReturn(Optional.of(travelRequest));
        when(travelRequest.getStartDate()).thenReturn(LocalDate.now().minusDays(1));
        when(travelRequest.getEndDate()).thenReturn(LocalDate.now().plusDays(1));
        when(reimbursements.findByClaim_Id(8L)).thenReturn(Optional.empty());

        ExpenseService service = new ExpenseService(claims, entries, mock(ReceiptRepository.class), reimbursements,
                requests, mock(AppUserRepository.class), mock(RequestPolicyEvaluationRepository.class),
                mock(PolicyViolationRepository.class), security, mock(AuditService.class),
                mock(ReceiptStorageService.class), mock(ReceiptFileValidator.class), mock(ExpensePolicyEvaluationService.class));
        var invalid = new ExpenseEntryRequest(8L, "FOOD", LocalDate.now(), new BigDecimal("0.00"), "INR", "meal");
        assertThrows(BusinessRuleException.class, () -> service.addEntry(invalid));
        verifyNoInteractions(entries);
    }

    @Test
    void rejectsWrongCurrencyAndUnsupportedCategory() {
        ExpenseClaimRepository claims = mock(ExpenseClaimRepository.class);
        ExpenseClaim claim = mock(ExpenseClaim.class);
        TravelRequest request = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        TravelRequestRepository requests = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        ReimbursementRepository reimbursements = mock(ReimbursementRepository.class);
        when(claims.findById(8L)).thenReturn(Optional.of(claim));
        when(claims.findByIdForUpdate(8L)).thenReturn(Optional.of(claim));
        when(claim.getStatus()).thenReturn("DRAFT");
        when(claim.getTravelRequest()).thenReturn(request);
        when(request.getId()).thenReturn(9L);
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(4L);
        when(requests.findById(9L)).thenReturn(Optional.of(request));
        when(request.getStartDate()).thenReturn(LocalDate.now().minusDays(1));
        when(request.getEndDate()).thenReturn(LocalDate.now().plusDays(1));
        when(security.requireActorId()).thenReturn(4L);
        when(reimbursements.findByClaim_Id(8L)).thenReturn(Optional.empty());
        var service = new ExpenseService(claims, mock(ExpenseEntryRepository.class), mock(ReceiptRepository.class),
                reimbursements, requests, mock(AppUserRepository.class), mock(RequestPolicyEvaluationRepository.class),
                mock(PolicyViolationRepository.class), security, mock(AuditService.class),
                mock(ReceiptStorageService.class), mock(ReceiptFileValidator.class), mock(ExpensePolicyEvaluationService.class));

        assertThrows(BusinessRuleException.class, () -> service.addEntry(
                new ExpenseEntryRequest(8L, "FOOD", LocalDate.now(), BigDecimal.ONE, "USD", null)));
        assertThrows(BusinessRuleException.class, () -> service.addEntry(
                new ExpenseEntryRequest(8L, "OTHER", LocalDate.now(), BigDecimal.ONE, "INR", null)));
    }
}
