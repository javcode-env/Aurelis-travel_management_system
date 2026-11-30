package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpensePolicyVersion;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ExpensePolicyVersionRepository extends JpaRepository<ExpensePolicyVersion, Long> {
    List<ExpensePolicyVersion> findByPolicy_IdOrderByRevisionDesc(Long policyId);
    List<ExpensePolicyVersion> findByPolicy_IdAndStatusOrderByRevisionDesc(Long policyId, String status);
    Optional<ExpensePolicyVersion> findFirstByPolicy_IdOrderByRevisionDesc(Long policyId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from ExpensePolicyVersion v where v.id = :id")
    Optional<ExpensePolicyVersion> findByIdForUpdate(@Param("id") Long id);
}
