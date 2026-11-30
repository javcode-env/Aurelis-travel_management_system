package com.aurelis.travel.dto.expense;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ExpenseEntryResponse(Long id, Long claimId, String category, LocalDate expenseDate,
                                   BigDecimal amount, String currency, String description, Integer nights) { }
