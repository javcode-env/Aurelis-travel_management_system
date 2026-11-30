package com.aurelis.travel.dto.expensepolicy;

public record ApplicableExpensePolicyResponse(ExpensePolicyResponse policy,
                                              ExpensePolicyVersionResponse version,
                                              boolean warning, String warningCode, String message) { }
