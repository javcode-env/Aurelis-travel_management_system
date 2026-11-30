package com.aurelis.travel.dto.expense;

import java.time.LocalDateTime;

/** Storage keys are kept internal and are not part of this API representation. */
public record ReceiptResponse(Long id, Long expenseEntryId, String originalName, String detectedMime,
                              Integer sizeBytes, LocalDateTime createdAt) { }
