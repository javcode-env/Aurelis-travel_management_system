package com.aurelis.travel.dto.reporting;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ExpenseReportResponse(LocalDate fromDate, LocalDate toDate, Long claimCount,
                                    Long entryCount, BigDecimal totalExpenses,
                                    BigDecimal totalReimbursements, String currency) { }
