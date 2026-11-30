package com.aurelis.travel.dto.expensepolicy;

import java.time.LocalDateTime;

public record ExpensePolicyAcknowledgementResponse(Long actorId, LocalDateTime acknowledgedAt, String explanation) { }
