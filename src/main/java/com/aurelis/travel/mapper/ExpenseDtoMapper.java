package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.expense.*;
import com.aurelis.travel.entity.ExpenseClaim;
import com.aurelis.travel.entity.ExpenseEntry;
import com.aurelis.travel.entity.Receipt;
import com.aurelis.travel.entity.Reimbursement;

public final class ExpenseDtoMapper {
    private ExpenseDtoMapper() { }
    public static ExpenseClaimResponse toResponse(ExpenseClaim c) {
        return c == null ? null : new ExpenseClaimResponse(c.getId(), c.getTravelRequest() == null ? null : c.getTravelRequest().getId(),
                c.getStatus(), c.getTotalAmount(), c.getCurrency(), c.getVersion(), c.getFirstSubmittedAt(), c.getSubmittedAt(),
                c.getApprovedAt(), c.getDecisionActor() == null ? null : c.getDecisionActor().getId(), c.getDecisionAt(), c.getDecisionReason());
    }
    public static ExpenseEntryResponse toResponse(ExpenseEntry e) {
        return e == null ? null : new ExpenseEntryResponse(e.getId(), e.getClaim() == null ? null : e.getClaim().getId(),
                e.getCategory() == null ? null : e.getCategory().name(), e.getExpenseDate(), e.getAmount(), e.getCurrency(), e.getDescription(), e.getNights());
    }
    public static ReceiptResponse toResponse(Receipt r) {
        return r == null ? null : new ReceiptResponse(r.getId(), r.getExpenseEntry() == null ? null : r.getExpenseEntry().getId(),
                r.getOriginalName(), r.getDetectedMime(), r.getSizeBytes(), r.getCreatedAt());
    }
    public static ReimbursementResponse toResponse(Reimbursement r) {
        return r == null ? null : new ReimbursementResponse(r.getId(), r.getClaim() == null ? null : r.getClaim().getId(), r.getAmount(),
                r.getReference(), r.getReimbursementDate(), r.getActor() == null ? null : r.getActor().getId(), r.getCreatedAt());
    }
}
