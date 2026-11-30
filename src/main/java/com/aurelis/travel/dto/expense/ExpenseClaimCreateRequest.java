package com.aurelis.travel.dto.expense;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** Claim status, totals, and decision metadata are managed by the application. */
public record ExpenseClaimCreateRequest(@NotNull @Positive Long travelRequestId) { }
