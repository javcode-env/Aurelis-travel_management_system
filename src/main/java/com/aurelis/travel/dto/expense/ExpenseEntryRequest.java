package com.aurelis.travel.dto.expense;

import com.aurelis.travel.dto.common.DtoValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ExpenseEntryRequest(@NotNull @Positive Long claimId,
                                  @NotBlank @Pattern(regexp = DtoValidationPatterns.EXPENSE_CATEGORY) String category,
                                  @NotNull @PastOrPresent LocalDate expenseDate,
                                  @NotNull @Positive @Digits(integer = 13, fraction = 2) BigDecimal amount,
                                  @NotBlank @Pattern(regexp = DtoValidationPatterns.INR_CURRENCY) String currency,
                                  @Size(max = 1000) String description,
                                  @Positive Integer nights) {
    public ExpenseEntryRequest(Long claimId, String category, LocalDate expenseDate, BigDecimal amount,
                               String currency, String description) {
        this(claimId, category, expenseDate, amount, currency, description, null);
    }
}
