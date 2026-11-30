package com.aurelis.travel.dto.reporting;

import com.aurelis.travel.dto.travel.TravelRequestSummaryResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record TravelReportResponse(LocalDate fromDate, LocalDate toDate, Long totalRequests,
                                   BigDecimal totalEstimatedBudget, String currency,
                                   List<TravelRequestSummaryResponse> requests) { }
