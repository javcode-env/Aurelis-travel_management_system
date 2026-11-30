package com.aurelis.travel.service.common;

/** Phase 11 integration point for authorization of privileged service operations. */
public interface TrustedOperationAuthorizer {
    void requireAdministrator();
    void requireFinanceOperator();
    void requireManagerOf(Long employeeId);
    void requireAssignedApproval(Long approvalStepId);
    void requireManager();
    void requireEmployee();
}
