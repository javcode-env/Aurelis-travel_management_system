package com.aurelis.travel.service.reporting;

import com.aurelis.travel.entity.*;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class ReportingServiceTest {
    @Test
    void aggregatesEntriesAndReimbursementSeparatelyWithoutJoinMultiplication() {
        var claims = mock(ExpenseClaimRepository.class);
        var entries = mock(ExpenseEntryRepository.class);
        var reimbursements = mock(ReimbursementRepository.class);
        var claim = mock(ExpenseClaim.class);
        var request = mock(TravelRequest.class);
        var employee = mock(AppUser.class);
        var first = mock(ExpenseEntry.class);
        var second = mock(ExpenseEntry.class);
        var reimbursement = mock(Reimbursement.class);

        when(claims.findAll(any(PageRequest.class))).thenReturn(new PageImpl<>(List.of(claim)));
        when(claim.getTravelRequest()).thenReturn(request);
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(12L);
        when(claim.getId()).thenReturn(31L);
        when(claim.getSubmittedAt()).thenReturn(LocalDateTime.of(2026, 3, 1, 10, 0));
        when(entries.findByClaim_IdOrderByExpenseDateAsc(eq(31L), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(first, second)));
        when(first.getExpenseDate()).thenReturn(LocalDate.of(2026, 3, 2));
        when(first.getAmount()).thenReturn(new BigDecimal("100.00"));
        when(second.getExpenseDate()).thenReturn(LocalDate.of(2026, 3, 3));
        when(second.getAmount()).thenReturn(new BigDecimal("250.00"));
        when(reimbursements.findByClaim_Id(31L)).thenReturn(Optional.of(reimbursement));
        when(reimbursement.getReimbursementDate()).thenReturn(LocalDate.of(2026, 3, 4));
        when(reimbursement.getAmount()).thenReturn(new BigDecimal("200.00"));
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        when(security.requireActorId()).thenReturn(12L);

        var response = new ReportingService(mock(TravelRequestRepository.class), claims, entries, reimbursements, security)
                .expenseReport(LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 31));

        assertEquals(1L, response.claimCount());
        assertEquals(2L, response.entryCount());
        assertEquals(new BigDecimal("350.00"), response.totalExpenses());
        assertEquals(new BigDecimal("200.00"), response.totalReimbursements());
        verify(entries, times(1)).findByClaim_IdOrderByExpenseDateAsc(eq(31L), any(PageRequest.class));
        verify(reimbursements, times(1)).findByClaim_Id(31L);
    }
}
