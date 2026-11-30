package com.aurelis.travel.security;

import com.aurelis.travel.entity.ApprovalStep;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.repository.ApprovalStepRepository;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.service.common.TrustedActorProvider;
import com.aurelis.travel.service.common.TrustedOperationAuthorizer;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
public class SecurityTrustedOperationAuthorizer implements TrustedOperationAuthorizer {
    private final TrustedActorProvider actors;
    private final AppUserRepository users;
    private final ApprovalStepRepository approvals;

    public SecurityTrustedOperationAuthorizer(TrustedActorProvider actors, AppUserRepository users, ApprovalStepRepository approvals) {
        this.actors = actors; this.users = users; this.approvals = approvals;
    }

    @Override
    public void requireAdministrator() {
        requireAuthority("ROLE_ADMIN");
    }

    @Override
    public void requireManager() { requireAuthority("ROLE_MANAGER"); }

    @Override
    public void requireEmployee() { requireAuthority("ROLE_EMPLOYEE"); }

    @Override
    public void requireFinanceOperator() {
        if (!hasAuthority("ROLE_FINANCE"))
            throw new UnauthorizedOperationException("Finance authority is required");
        actors.requireCurrentActorId();
    }

    @Override
    public void requireManagerOf(Long employeeId) {
        Long actorId = actors.requireCurrentActorId();
        if (!hasAuthority("ROLE_MANAGER")) throw new UnauthorizedOperationException("Manager authority is required");
        AppUser employee = users.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee", employeeId));
        if (employee.getManagerUser() == null || !actorId.equals(employee.getManagerUser().getId()))
            throw new UnauthorizedOperationException("The current manager is not assigned to this employee");
    }

    @Override
    public void requireAssignedApproval(Long approvalStepId) {
        Long actorId = actors.requireCurrentActorId();
        ApprovalStep step = approvals.findById(approvalStepId)
                .orElseThrow(() -> new ResourceNotFoundException("Approval step", approvalStepId));
        boolean assignedDirectly = step.getAssignedUser() != null && actorId.equals(step.getAssignedUser().getId());
        boolean assignedByRole = step.getAssignedRole() != null && hasAuthority("ROLE_" + step.getAssignedRole().getCode());
        if (!assignedDirectly && !assignedByRole) throw new UnauthorizedOperationException("Actor is not assigned to this approval step");
        if ("MANAGER".equals(step.getStage())) {
            if (!hasAuthority("ROLE_MANAGER")) throw new UnauthorizedOperationException("Manager authority is required");
            Long employeeId = step.getTravelRequest().getEmployee().getId();
            AppUser employee = users.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee", employeeId));
            if (employee.getManagerUser() == null || !actorId.equals(employee.getManagerUser().getId()))
                throw new UnauthorizedOperationException("Actor is not the employee's assigned manager");
        } else if ("ADMIN".equals(step.getStage())) {
            if (!hasAuthority("ROLE_ADMIN")) throw new UnauthorizedOperationException("Admin authority is required");
        } else {
            throw new UnauthorizedOperationException("Approval stage is unsupported");
        }
    }

    private void requireAuthority(String authority) {
        actors.requireCurrentActorId();
        if (!hasAuthority(authority)) throw new UnauthorizedOperationException(authority + " authority is required");
    }
    private boolean hasAuthority(String authority) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority).anyMatch(authority::equals);
    }
}
