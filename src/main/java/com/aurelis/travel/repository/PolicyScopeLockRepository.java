package com.aurelis.travel.repository;

import com.aurelis.travel.entity.PolicyScopeLock;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PolicyScopeLockRepository extends JpaRepository<PolicyScopeLock, String> {
    // JpaRepository already exposes findById(String scopeKey).
}
