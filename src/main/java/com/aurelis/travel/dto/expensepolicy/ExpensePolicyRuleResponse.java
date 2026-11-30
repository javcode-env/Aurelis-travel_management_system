package com.aurelis.travel.dto.expensepolicy;

import java.math.BigDecimal;

public record ExpensePolicyRuleResponse(Long id, String ruleCode, String ruleType, String category,
                                        String limitScope, BigDecimal configuredAmount, String currency,
                                        String enforcementLevel) { }
