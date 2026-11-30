package com.aurelis.travel.dto.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record TravelRequestSummaryResponse(Long id, String destination, LocalDate startDate, LocalDate endDate,
                                          BigDecimal estimatedBudget, String currency, String status,
                                          String currentStage, LocalDateTime submittedAt) { }
