package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "policy_scope_lock")
public class PolicyScopeLock {

    @Id
    @Column(name = "scope_key", nullable = false, length = 40)
    private String scopeKey;

    @Column(name = "lock_version", nullable = false, columnDefinition = "BIGINT NOT NULL DEFAULT 0")
    private Long lockVersion = 0L;

    protected PolicyScopeLock() {
    }

    public PolicyScopeLock(String scopeKey) {
        this.scopeKey = scopeKey;
    }

    public String getScopeKey() {
        return scopeKey;
    }

    public Long getLockVersion() {
        return lockVersion;
    }

    public void setLockVersion(Long lockVersion) {
        this.lockVersion = lockVersion;
    }
}
