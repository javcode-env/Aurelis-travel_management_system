package com.aurelis.travel.service.auth;

import com.aurelis.travel.dto.auth.RegisterRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RegistrationServiceTest {
    @Test
    void normalizesEmailHashesPasswordAndAssignsOnlyEmployeeRole() {
        AppUserRepository users = mock(AppUserRepository.class);
        RoleRepository roles = mock(RoleRepository.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        ObjectProvider<org.springframework.security.crypto.password.PasswordEncoder> encoders = mock(ObjectProvider.class);
        var encoder = new BCryptPasswordEncoder(4);
        when(encoders.getIfAvailable()).thenReturn(encoder);
        Role employee = mock(Role.class);
        when(employee.getCode()).thenReturn("EMPLOYEE");
        when(roles.findByCode("EMPLOYEE")).thenReturn(java.util.Optional.of(employee));
        when(users.save(any(AppUser.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRoles.save(any(UserRole.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = new RegistrationService(users, roles, userRoles, encoders, mock(AuditService.class))
                .register(new RegisterRequest("  Jane.Doe@Example.Test ", "test-password", "Jane Doe"));

        var userCaptor = org.mockito.ArgumentCaptor.forClass(AppUser.class);
        verify(users).save(userCaptor.capture());
        AppUser created = userCaptor.getValue();
        assertEquals("jane.doe@example.test", created.getEmail());
        assertNotEquals("test-password", created.getPasswordHash());
        assertTrue(encoder.matches("test-password", created.getPasswordHash()));
        var linkCaptor = org.mockito.ArgumentCaptor.forClass(UserRole.class);
        verify(userRoles).save(linkCaptor.capture());
        assertEquals("EMPLOYEE", linkCaptor.getValue().getRole().getCode());
        verify(roles).findByCode("EMPLOYEE");
        assertEquals(created.getEmail(), response.email());
    }

    @Test
    void rejectsDuplicateNormalizedEmailBeforePasswordEncoding() {
        AppUserRepository users = mock(AppUserRepository.class);
        when(users.existsByEmail("jane@example.test")).thenReturn(true);
        ObjectProvider<org.springframework.security.crypto.password.PasswordEncoder> encoders = mock(ObjectProvider.class);

        assertThrows(DuplicateResourceException.class, () -> new RegistrationService(users, mock(RoleRepository.class),
                mock(UserRoleRepository.class), encoders, mock(AuditService.class))
                .register(new RegisterRequest(" Jane@Example.Test ", "password", "Jane")));
        verifyNoInteractions(encoders);
        verify(users, never()).save(any());
    }
}
