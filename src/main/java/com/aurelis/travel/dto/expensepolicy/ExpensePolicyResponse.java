package com.aurelis.travel.dto.expensepolicy;

import java.time.LocalDateTime;

public record ExpensePolicyResponse(Long id, String name, Long departmentId, String departmentName,
                                   String scopeKey, Boolean active, Long version,
                                   LocalDateTime createdAt, LocalDateTime updatedAt) { }
