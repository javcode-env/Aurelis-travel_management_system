package com.aurelis.travel.dto.policy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

public record TravelPolicyResponse(Long id, String name, Long departmentId, Integer revision, Boolean active,
                                   BigDecimal budgetLimit, String currency, LocalDate effectiveFrom,
                                   LocalDate effectiveTo, Set<String> allowedClasses) { }
