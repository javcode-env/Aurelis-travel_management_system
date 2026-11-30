package com.aurelis.travel.dto.expense;

import com.aurelis.travel.dto.expensepolicy.ExpensePolicyEvaluationResponse;

public record ExpenseClaimSubmissionResult(ExpenseClaimResponse claim,
                                           ExpensePolicyEvaluationResponse evaluation,
                                           boolean blocked) { }
