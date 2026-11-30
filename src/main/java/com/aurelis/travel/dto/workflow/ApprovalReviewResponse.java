package com.aurelis.travel.dto.workflow;

import com.aurelis.travel.dto.policy.PolicyEvaluationResponse;
import com.aurelis.travel.dto.travel.TravelRequestResponse;

public record ApprovalReviewResponse(TravelRequestResponse request, ApprovalStepResponse managerDecision,
                                     PolicyEvaluationResponse policyEvaluation) { }
