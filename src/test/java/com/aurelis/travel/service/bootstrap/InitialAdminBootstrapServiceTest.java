package com.aurelis.travel.service.bootstrap;

import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.AuditEventRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InitialAdminBootstrapServiceTest {
    @Test
    void createsAnAdminWithAnEncodedPasswordAndSystemAudit() {
        AppUserRepository users = mock(AppUserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        AuditService audit = mock(AuditService.class);
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
        Role adminRole = mock(Role.class);
        when(adminRole.getId()).thenReturn(2L);
        when(adminRole.getCode()).thenReturn("ADMIN");
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(adminRole));
        when(userRoles.countByRole_Code("ADMIN")).thenReturn(0L);
        when(users.existsByEmail("root@example.test")).thenReturn(false);
        when(users.save(any(AppUser.class))).thenAnswer(call -> call.getArgument(0));

        var service = new InitialAdminBootstrapService(users, roles, userRoles, encoder, audit, mock(AuditEventRepository.class));
        service.bootstrap(" Root@Example.Test ", "a-long-test-password", "Root Administrator");

        var accountCaptor = org.mockito.ArgumentCaptor.forClass(AppUser.class);
        verify(users).save(accountCaptor.capture());
        assertEquals("root@example.test", accountCaptor.getValue().getEmail());
        assertNotEquals("a-long-test-password", accountCaptor.getValue().getPasswordHash());
        assertTrue(encoder.matches("a-long-test-password", accountCaptor.getValue().getPasswordHash()));
        var linkCaptor = org.mockito.ArgumentCaptor.forClass(UserRole.class);
        verify(userRoles).save(linkCaptor.capture());
        assertSame(adminRole, linkCaptor.getValue().getRole());
        verify(audit).recordSystem("INITIAL_ADMIN_BOOTSTRAPPED", "app_user", null,
                null, "ADMIN", null, null);
    }

    @Test
    void permanentlyRejectsBootstrapAfterAnyAdminAssignment() {
        AppUserRepository users = mock(AppUserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        Role adminRole = mock(Role.class);
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(adminRole));
        when(userRoles.countByRole_Code("ADMIN")).thenReturn(1L);

        var service = new InitialAdminBootstrapService(users, roles, userRoles,
                new BCryptPasswordEncoder(4), mock(AuditService.class), mock(AuditEventRepository.class));

        assertThrows(BusinessRuleException.class,
                () -> service.bootstrap("root@example.test", "a-long-test-password", "Root Administrator"));
        verify(users, never()).save(any());
    }

    @Test
    void auditMarkerKeepsBootstrapClosedEvenIfTheRoleLinkIsAbsent() {
        AppUserRepository users = mock(AppUserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        AuditEventRepository auditEvents = mock(AuditEventRepository.class);
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(mock(Role.class)));
        when(userRoles.countByRole_Code("ADMIN")).thenReturn(0L);
        when(auditEvents.existsByEventTypeAndEntityType("INITIAL_ADMIN_BOOTSTRAPPED", "app_user"))
                .thenReturn(true);
        var service = new InitialAdminBootstrapService(users, roles, userRoles,
                new BCryptPasswordEncoder(4), mock(AuditService.class), auditEvents);

        assertFalse(service.isAvailable());
        assertThrows(BusinessRuleException.class,
                () -> service.bootstrap("root@example.test", "a-long-test-password", "Root Administrator"));
        verify(users, never()).save(any());
    }

    @Test
    void rejectsWeakBootstrapPassword() {
        var roles = mock(RoleRepository.class);
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(mock(Role.class)));
        var service = new InitialAdminBootstrapService(mock(AppUserRepository.class), roles,
                mockUserRoles(), new BCryptPasswordEncoder(4), mock(AuditService.class), mock(AuditEventRepository.class));
        assertThrows(BusinessRuleException.class,
                () -> service.bootstrap("root@example.test", "short", "Root Administrator"));
    }

    private static UserRoleRepository mockUserRoles() {
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        when(userRoles.countByRole_Code("ADMIN")).thenReturn(0L);
        return userRoles;
    }
}
