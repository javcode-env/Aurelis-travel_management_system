package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpensePolicy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ExpensePolicyRepository extends JpaRepository<ExpensePolicy, Long> {
    Optional<ExpensePolicy> findByScopeKey(String scopeKey);
    Optional<ExpensePolicy> findByDepartment_Id(Long departmentId);
    Optional<ExpensePolicy> findByDepartmentIsNull();
    Page<ExpensePolicy> findByActive(Boolean active, Pageable pageable);
}
