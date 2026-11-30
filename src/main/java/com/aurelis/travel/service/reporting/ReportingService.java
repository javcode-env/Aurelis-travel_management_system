package com.aurelis.travel.service.reporting;

import com.aurelis.travel.dto.reporting.ExpenseReportResponse;
import com.aurelis.travel.dto.reporting.TravelReportResponse;
import com.aurelis.travel.dto.travel.TravelRequestSummaryResponse;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.mapper.TravelRequestDtoMapper;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Service
public class ReportingService {
    private final TravelRequestRepository requests;
    private final ExpenseClaimRepository claims;
    private final ExpenseEntryRepository entries;
    private final ReimbursementRepository reimbursements;
    private final ServiceSecurityContext security;

    public ReportingService(TravelRequestRepository requests, ExpenseClaimRepository claims, ExpenseEntryRepository entries,
                            ReimbursementRepository reimbursements, ServiceSecurityContext security) {
        this.requests = requests; this.claims = claims; this.entries = entries; this.reimbursements = reimbursements; this.security = security;
    }

    @Transactional(readOnly = true)
    public Page<TravelRequestSummaryResponse> myTravelSummaries(Pageable pageable) {
        return requests.findByEmployee_Id(security.requireActorId(), pageable).map(TravelRequestDtoMapper::toSummary);
    }

    @Transactional(readOnly = true)
    public TravelReportResponse travelReport(LocalDate from, LocalDate to) { return buildTravelReport(from, to, null); }

    @Transactional(readOnly = true)
    public TravelReportResponse departmentTravelReport(Long departmentId, LocalDate from, LocalDate to) {
        if (departmentId == null) throw new BusinessRuleException("Department ID is required");
        security.requireAdministrator();
        return buildTravelReport(from, to, departmentId);
    }

    @Transactional(readOnly = true)
    public ExpenseReportResponse expenseReport(LocalDate from, LocalDate to) {
        return buildExpenseReport(from, to, security.requireActorId(), null);
    }

    @Transactional(readOnly = true)
    public ExpenseReportResponse departmentExpenseReport(Long departmentId, LocalDate from, LocalDate to) {
        if (departmentId == null) throw new BusinessRuleException("Department ID is required");
        security.requireAdministrator();
        return buildExpenseReport(from, to, null, departmentId);
    }

    private ExpenseReportResponse buildExpenseReport(LocalDate from, LocalDate to, Long actorId, Long departmentId) {
        validateRange(from, to);
        BigDecimal expenseTotal = BigDecimal.ZERO.setScale(2);
        BigDecimal reimbursementTotal = BigDecimal.ZERO.setScale(2);
        long claimCount = 0, entryCount = 0;
        int page = 0;
        Page<ExpenseClaim> claimPage;
        do {
            claimPage = claims.findAll(PageRequest.of(page++, 300));
            for (ExpenseClaim claim : claimPage.getContent()) {
                if (claim.getTravelRequest() == null) continue;
                if (actorId != null && (claim.getTravelRequest().getEmployee() == null
                        || !actorId.equals(claim.getTravelRequest().getEmployee().getId()))) continue;
                if (departmentId != null && (claim.getTravelRequest().getDepartmentSnapshot() == null
                        || !departmentId.equals(claim.getTravelRequest().getDepartmentSnapshot().getId()))) continue;
                if (claim.getSubmittedAt() != null && inRange(claim.getSubmittedAt().toLocalDate(), from, to)) claimCount++;
                int entryPage = 0;
                Page<ExpenseEntry> entriesPage;
                do {
                    entriesPage = entries.findByClaim_IdOrderByExpenseDateAsc(claim.getId(), PageRequest.of(entryPage++, 500));
                    for (ExpenseEntry entry : entriesPage.getContent()) if (inRange(entry.getExpenseDate(), from, to)) {
                        expenseTotal = expenseTotal.add(entry.getAmount()); entryCount++;
                    }
                } while (entriesPage.hasNext());
                Reimbursement reimbursement = reimbursements.findByClaim_Id(claim.getId()).orElse(null);
                if (reimbursement != null && inRange(reimbursement.getReimbursementDate(), from, to))
                    reimbursementTotal = reimbursementTotal.add(reimbursement.getAmount());
            }
        } while (claimPage.hasNext());
        return new ExpenseReportResponse(from, to, claimCount, entryCount, expenseTotal, reimbursementTotal, "INR");
    }

    private TravelReportResponse buildTravelReport(LocalDate from, LocalDate to, Long departmentId) {
        validateRange(from, to);
        Long actorId = departmentId == null ? security.requireActorId() : null;
        BigDecimal total = BigDecimal.ZERO.setScale(2);
        List<TravelRequestSummaryResponse> summaries = new ArrayList<>();
        long count = 0;
        int page = 0;
        Page<TravelRequest> requestPage;
        do {
            requestPage = requests.findAll(PageRequest.of(page++, 500));
            for (TravelRequest request : requestPage.getContent()) {
                if (request.getStartDate() == null || !inRange(request.getStartDate(), from, to)) continue;
                if (departmentId != null && (request.getDepartmentSnapshot() == null
                        || !departmentId.equals(request.getDepartmentSnapshot().getId()))) continue;
                if (departmentId == null && (request.getEmployee() == null
                        || !actorId.equals(request.getEmployee().getId()))) continue;
                count++; if (request.getEstimatedBudget() != null) total = total.add(request.getEstimatedBudget());
                summaries.add(TravelRequestDtoMapper.toSummary(request));
            }
        } while (requestPage.hasNext());
        return new TravelReportResponse(from, to, count, total, "INR", List.copyOf(summaries));
    }

    private static boolean inRange(LocalDate value, LocalDate from, LocalDate to) { return !value.isBefore(from) && !value.isAfter(to); }
    private static void validateRange(LocalDate from, LocalDate to) {
        if (from == null || to == null || to.isBefore(from)) throw new BusinessRuleException("Invalid report date range");
    }
}
