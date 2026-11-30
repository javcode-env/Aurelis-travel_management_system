package com.aurelis.travel.service.policy;

import com.aurelis.travel.entity.Department;
import com.aurelis.travel.entity.TravelPolicy;
import com.aurelis.travel.entity.TravelClass;
import com.aurelis.travel.entity.TravelPolicyAllowedClass;
import com.aurelis.travel.entity.PolicyScopeLock;
import com.aurelis.travel.dto.policy.TravelPolicyUpdateRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TravelPolicyServiceTest {
    @Test
    void revisionWithoutActiveFieldPreservesPreviouslyActiveState() {
        var policies = mock(TravelPolicyRepository.class);
        var allowedClasses = mock(TravelPolicyAllowedClassRepository.class);
        var security = mock(ServiceSecurityContext.class);
        var entityManager = mock(EntityManager.class);
        Department department = mock(Department.class);
        when(department.getId()).thenReturn(20L);
        TravelPolicy prior = mock(TravelPolicy.class);
        when(prior.getId()).thenReturn(7L);
        when(prior.getName()).thenReturn("Current");
        when(prior.getDepartment()).thenReturn(department);
        when(prior.getRevision()).thenReturn(1);
        when(prior.getActive()).thenReturn(true);
        when(prior.getBudgetLimit()).thenReturn(new BigDecimal("1000.00"));
        when(prior.getCurrency()).thenReturn("INR");
        when(prior.getEffectiveFrom()).thenReturn(LocalDate.of(2026, 1, 1));
        when(prior.getEffectiveTo()).thenReturn(null);
        when(policies.findById(7L)).thenReturn(java.util.Optional.of(prior));
        when(policies.findAll(any(PageRequest.class))).thenReturn(new PageImpl<>(List.of(prior)));
        when(policies.findByDepartment_IdAndActive(eq(20L), eq(true), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of()));
        when(policies.save(any(TravelPolicy.class))).thenAnswer(invocation -> invocation.getArgument(0));
        var priorAllowedClass = TravelPolicyAllowedClass.create(prior, TravelClass.ECONOMY);
        when(allowedClasses.findById_PolicyId(eq(7L), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(priorAllowedClass)));
        when(entityManager.find(PolicyScopeLock.class, "GLOBAL", LockModeType.PESSIMISTIC_WRITE))
                .thenReturn(new PolicyScopeLock("GLOBAL"));
        var service = new TravelPolicyService(policies, allowedClasses, mock(TravelRequestRepository.class),
                mock(RequestPolicyEvaluationRepository.class), mock(PolicyViolationRepository.class), mock(DepartmentRepository.class),
                entityManager, security, mock(AuditService.class), mock(AppUserRepository.class));

        var response = service.revise(7L, new TravelPolicyUpdateRequest("Revised", null, null, null,
                null, null, null, null));

        assertTrue(response.active());
        verify(prior).setActive(false);
    }

    @Test
    void resolvesDepartmentPolicyAheadOfGlobalPolicy() {
        var policies = mock(TravelPolicyRepository.class);
        TravelPolicy global = policy(null, 3, LocalDate.of(2026, 1, 1));
        Department department = mock(Department.class);
        when(department.getId()).thenReturn(20L);
        TravelPolicy scoped = policy(department, 1, LocalDate.of(2026, 1, 1));
        when(policies.findByDepartment_IdAndActive(eq(20L), eq(true), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(scoped)));
        when(policies.findByDepartmentIsNullAndActive(eq(true), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(global)));
        var service = service(policies);

        assertSame(scoped, service.resolveApplicable(20L, LocalDate.of(2026, 6, 1)));
    }

    @Test
    void rejectsInvalidDateAndUnapprovedTravelClassInsteadOfGuessing() {
        var service = service(mock(TravelPolicyRepository.class));
        assertThrows(BusinessRuleException.class, () -> service.resolveApplicable(3L, null));
        assertThrows(ResourceNotFoundException.class, () -> service.evaluateRequest(42L));
    }

    private static TravelPolicy policy(Department department, int revision, LocalDate from) {
        TravelPolicy policy = mock(TravelPolicy.class);
        when(policy.getDepartment()).thenReturn(department);
        when(policy.getRevision()).thenReturn(revision);
        when(policy.getEffectiveFrom()).thenReturn(from);
        when(policy.getEffectiveTo()).thenReturn(null);
        return policy;
    }

    private static TravelPolicyService service(TravelPolicyRepository policies) {
        return new TravelPolicyService(policies, mock(TravelPolicyAllowedClassRepository.class), mock(TravelRequestRepository.class),
                mock(RequestPolicyEvaluationRepository.class), mock(PolicyViolationRepository.class), mock(DepartmentRepository.class),
                mock(EntityManager.class), mock(ServiceSecurityContext.class), mock(AuditService.class), mock(AppUserRepository.class));
    }
}
