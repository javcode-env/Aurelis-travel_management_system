package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpensePolicyRule;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExpensePolicyRuleRepository extends JpaRepository<ExpensePolicyRule, Long> {
    List<ExpensePolicyRule> findByPolicyVersion_IdOrderByRuleCode(Long versionId);
    void deleteByPolicyVersion_Id(Long versionId);
}
