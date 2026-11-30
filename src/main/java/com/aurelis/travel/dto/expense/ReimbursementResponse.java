package com.aurelis.travel.dto.expense;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record ReimbursementResponse(Long id, Long claimId, BigDecimal amount, String reference,
                                    LocalDate reimbursementDate, Long actorId, LocalDateTime createdAt) { }
