package com.aurelis.travel.service.expense;

import com.aurelis.travel.entity.*;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.expense.storage.ReceiptFileValidator;
import com.aurelis.travel.service.expense.storage.ReceiptStorageService;
import com.aurelis.travel.service.expensepolicy.ExpensePolicyEvaluationService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReceiptUploadRollbackTest {
    @Test
    void failedMetadataPersistenceDeletesStoredObjectAfterTransactionRollback() throws Exception {
        var fixture = fixture();
        doNothing().when(fixture.storage()).store(any(), any());
        when(fixture.receipts().save(any())).thenThrow(new IllegalStateException("simulated metadata write failure"));
        TransactionSynchronizationManager.initSynchronization();
        try {
            assertThrows(IllegalStateException.class, () -> fixture.service().uploadReceipt(9L, validPdf()));
            assertEquals(1, TransactionSynchronizationManager.getSynchronizations().size());
            for (TransactionSynchronization synchronization : TransactionSynchronizationManager.getSynchronizations())
                synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
            verify(fixture.storage()).delete(any());
            verify(fixture.audit(), never()).recordCurrentActor(any(), any(), any(), any(), any(), any(), any());
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void storageFailureDoesNotWriteReceiptMetadata() throws Exception {
        var fixture = fixture();
        doThrow(new IOException("simulated private storage failure")).when(fixture.storage()).store(any(), any());
        TransactionSynchronizationManager.initSynchronization();
        try {
            assertThrows(IllegalStateException.class, () -> fixture.service().uploadReceipt(9L, validPdf()));
            verify(fixture.receipts(), never()).save(any());
            verify(fixture.audit(), never()).recordCurrentActor(any(), any(), any(), any(), any(), any(), any());
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    private Fixture fixture() {
        ExpenseClaimRepository claims = mock(ExpenseClaimRepository.class);
        ExpenseEntryRepository entries = mock(ExpenseEntryRepository.class);
        ReceiptRepository receipts = mock(ReceiptRepository.class);
        ReimbursementRepository reimbursements = mock(ReimbursementRepository.class);
        TravelRequestRepository requests = mock(TravelRequestRepository.class);
        ServiceSecurityContext security = mock(ServiceSecurityContext.class);
        AuditService audit = mock(AuditService.class);
        ReceiptStorageService storage = mock(ReceiptStorageService.class);
        var validator = new ReceiptFileValidator(new com.aurelis.travel.service.expense.storage.ReceiptStorageProperties());
        ExpenseClaim claim = mock(ExpenseClaim.class);
        ExpenseEntry entry = mock(ExpenseEntry.class);
        TravelRequest request = mock(TravelRequest.class);
        AppUser employee = mock(AppUser.class);
        when(entries.findById(9L)).thenReturn(Optional.of(entry));
        when(entry.getClaim()).thenReturn(claim);
        when(claim.getId()).thenReturn(7L);
        when(claims.findByIdForUpdate(7L)).thenReturn(Optional.of(claim));
        when(claim.getTravelRequest()).thenReturn(request);
        when(claim.getStatus()).thenReturn("DRAFT");
        when(request.getId()).thenReturn(8L);
        when(request.getEmployee()).thenReturn(employee);
        when(employee.getId()).thenReturn(3L);
        when(requests.findById(8L)).thenReturn(Optional.of(request));
        when(security.requireActorId()).thenReturn(3L);
        when(receipts.findByExpenseEntry_Id(9L)).thenReturn(Optional.empty());
        ExpenseService service = new ExpenseService(claims, entries, receipts, reimbursements, requests,
                mock(AppUserRepository.class), mock(RequestPolicyEvaluationRepository.class),
                mock(PolicyViolationRepository.class), security, audit, storage, validator, mock(ExpensePolicyEvaluationService.class));
        return new Fixture(service, receipts, storage, audit);
    }

    private static MockMultipartFile validPdf() {
        return new MockMultipartFile("file", "bill.pdf", "application/pdf", "%PDF-1.4\nfile".getBytes(java.nio.charset.StandardCharsets.US_ASCII));
    }

    private record Fixture(ExpenseService service, ReceiptRepository receipts, ReceiptStorageService storage, AuditService audit) { }
}
