package com.aurelis.travel.dto.travel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record TravelRequestResponse(Long id, Long employeeId, Long departmentSnapshotId,
                                    String departmentCodeSnapshot, String departmentNameSnapshot,
                                    String destination, String purpose, LocalDate startDate, LocalDate endDate,
                                    String tripTimezone, BigDecimal estimatedBudget, String currency,
                                    String travelClass, String status, String currentStage,
                                    LocalDateTime submittedAt, LocalDateTime createdAt, LocalDateTime updatedAt) { }
