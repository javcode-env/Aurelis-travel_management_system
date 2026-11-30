package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.policy.PolicyEvaluationResponse;
import com.aurelis.travel.dto.policy.PolicyViolationResponse;
import com.aurelis.travel.dto.policy.TravelPolicyResponse;
import com.aurelis.travel.entity.PolicyViolation;
import com.aurelis.travel.entity.RequestPolicyEvaluation;
import com.aurelis.travel.entity.TravelPolicy;
import com.aurelis.travel.entity.Department;
import java.util.List;
import java.util.Set;

public final class PolicyDtoMapper {
    private PolicyDtoMapper() { }
    public static TravelPolicyResponse toResponse(TravelPolicy p, Set<String> allowedClasses) {
        return p == null ? null : new TravelPolicyResponse(p.getId(), p.getName(), p.getDepartment() == null ? null : p.getDepartment().getId(),
                p.getRevision(), p.getActive(), p.getBudgetLimit(), p.getCurrency(), p.getEffectiveFrom(), p.getEffectiveTo(),
                allowedClasses == null ? Set.of() : Set.copyOf(allowedClasses));
    }
    public static PolicyEvaluationResponse toResponse(RequestPolicyEvaluation e, List<PolicyViolationResponse> violations) {
        return e == null ? null : new PolicyEvaluationResponse(e.getId(), e.getTravelRequest() == null ? null : e.getTravelRequest().getId(),
                e.getPolicy() == null ? null : e.getPolicy().getId(), e.getPolicyRevision(), e.getPolicyName(), e.getBudgetLimit(),
                e.getAllowedClassesCsv(), e.getEvaluatedAt(), violations == null ? List.of() : List.copyOf(violations));
    }
    public static PolicyViolationResponse toResponse(PolicyViolation v) {
        return v == null ? null : new PolicyViolationResponse(v.getId(), v.getRuleCode(), v.getExplanation(), v.getObservedValue(), v.getAllowedValue());
    }
}
