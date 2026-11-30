package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.expensepolicy.*;
import com.aurelis.travel.entity.*;
import java.util.List;

public final class ExpensePolicyDtoMapper {
    private ExpensePolicyDtoMapper() { }
    public static ExpensePolicyResponse toResponse(ExpensePolicy p) {
        return new ExpensePolicyResponse(p.getId(), p.getName(), p.getDepartment() == null ? null : p.getDepartment().getId(),
                p.getDepartment() == null ? null : p.getDepartment().getName(), p.getScopeKey(), p.getActive(), p.getVersion(), p.getCreatedAt(), p.getUpdatedAt());
    }
    public static ExpensePolicyRuleResponse toResponse(ExpensePolicyRule r) {
        return new ExpensePolicyRuleResponse(r.getId(), r.getRuleCode(), r.getRuleType(), r.getCategory(), r.getLimitScope(),
                r.getConfiguredAmount(), r.getCurrency(), r.getEnforcementLevel());
    }
    public static ExpensePolicyVersionResponse toResponse(ExpensePolicyVersion v, List<ExpensePolicyRule> rules) {
        return new ExpensePolicyVersionResponse(v.getId(), v.getPolicy().getId(), v.getRevision(), v.getStatus(),
                v.getEffectiveFrom(), v.getEffectiveTo(), v.getVersion(), v.getCreatedAt(), v.getPublishedAt(),
                rules.stream().map(ExpensePolicyDtoMapper::toResponse).toList());
    }
    public static ExpensePolicyViolationResponse toResponse(ExpensePolicyViolation v) {
        return new ExpensePolicyViolationResponse(v.getId(), v.getRuleCode(), v.getSeverity(), v.getCategory(),
                v.getExpenseEntry() == null ? null : v.getExpenseEntry().getId(), v.getAffectedDate(),
                v.getObservedAmount(), v.getConfiguredAmount(), v.getExplanation(), v.getSuggestedCorrection());
    }
}
