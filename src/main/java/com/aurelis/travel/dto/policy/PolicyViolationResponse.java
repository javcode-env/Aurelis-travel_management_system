package com.aurelis.travel.dto.policy;

public record PolicyViolationResponse(Long id, String ruleCode, String explanation,
                                      String observedValue, String allowedValue) { }
