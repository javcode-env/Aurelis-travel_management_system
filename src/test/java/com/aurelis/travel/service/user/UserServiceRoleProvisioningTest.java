package com.aurelis.travel.service.user;

import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Department;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRoleId;
import com.aurelis.travel.dto.user.UserUpdateRequest;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserServiceRoleProvisioningTest {
    @Test
    void assignsSupportedRoleToActiveUserAndAuditsIt() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);
        var audit = mock(AuditService.class);
        Role adminRole = mock(Role.class);
        AppUser target = activeUser(41L, null);
        when(adminRole.getId()).thenReturn(9L);
        when(adminRole.getCode()).thenReturn("ADMIN");
        when(adminRole.getCode()).thenReturn("ADMIN");
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(adminRole));
        when(users.findByIdForUpdate(41L)).thenReturn(Optional.of(target));
        when(userRoles.existsById(any(UserRoleId.class))).thenReturn(false);

        service(users, roles, userRoles, security, audit).assignRole(41L, " admin ");

        verify(userRoles).save(argThat(link -> "ADMIN".equals(link.getRole().getCode())));
        verify(audit).recordCurrentActor("USER_ROLE_ASSIGNED", "app_user", 41L,
                null, "ADMIN", null, null);
    }

    @Test
    void rejectsUnsupportedRoleCodeBeforeLoadingTarget() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);

        assertThrows(BusinessRuleException.class,
                () -> service(users, roles, userRoles, security, mock(AuditService.class)).assignRole(41L, "OWNER"));
        verifyNoInteractions(roles, users, userRoles);
    }

    @Test
    void managerRoleRequiresAnActiveDepartment() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);
        Role managerRole = mock(Role.class);
        when(roles.findByCode("MANAGER")).thenReturn(Optional.of(managerRole));
        AppUser target = activeUser(41L, null);
        when(users.findByIdForUpdate(41L)).thenReturn(Optional.of(target));

        assertThrows(BusinessRuleException.class,
                () -> service(users, roles, userRoles, security, mock(AuditService.class)).assignRole(41L, "MANAGER"));
        verify(userRoles, never()).save(any());
    }

    @Test
    void duplicateAssignmentIsIdempotent() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);
        Role financeRole = mock(Role.class);
        when(roles.findByCode("FINANCE")).thenReturn(Optional.of(financeRole));
        AppUser target = activeUser(41L, null);
        when(users.findByIdForUpdate(41L)).thenReturn(Optional.of(target));
        when(userRoles.existsById(any(UserRoleId.class))).thenReturn(true);

        service(users, roles, userRoles, security, mock(AuditService.class)).assignRole(41L, "FINANCE");

        verify(userRoles, never()).save(any());
    }

    @Test
    void lastActiveAdministratorCannotBeDeactivated() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);
        Role adminRole = mock(Role.class);
        AppUser admin = activeUser(41L, null);
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(adminRole));
        when(users.findByIdForUpdate(41L)).thenReturn(Optional.of(admin));
        when(userRoles.existsById_UserIdAndRole_Code(41L, "ADMIN")).thenReturn(true);
        when(users.countActiveAdministratorAssignments()).thenReturn(1L);

        assertThrows(BusinessRuleException.class,
                () -> service(users, roles, userRoles, security, mock(AuditService.class)).setActive(41L, false));
        verify(admin, never()).setActive(false);
    }

    @Test
    void adminProfilePatchCannotDeactivateTheLastActiveAdministrator() {
        var users = mock(AppUserRepository.class);
        var roles = mock(RoleRepository.class);
        var userRoles = mock(UserRoleRepository.class);
        var security = mock(ServiceSecurityContext.class);
        Role adminRole = mock(Role.class);
        AppUser admin = activeUser(41L, null);
        when(roles.findByCodeForUpdate("ADMIN")).thenReturn(Optional.of(adminRole));
        when(users.findByIdForUpdate(41L)).thenReturn(Optional.of(admin));
        when(userRoles.existsById_UserIdAndRole_Code(41L, "ADMIN")).thenReturn(true);
        when(users.countActiveAdministratorAssignments()).thenReturn(1L);

        assertThrows(BusinessRuleException.class, () -> service(users, roles, userRoles, security,
                mock(AuditService.class)).updateUserAdministration(41L,
                new UserUpdateRequest("admin@example.test", "Admin", null, null, false)));
        verify(admin, never()).setActive(false);
    }

    private static UserService service(AppUserRepository users, RoleRepository roles,
                                       UserRoleRepository userRoles, ServiceSecurityContext security,
                                       AuditService audit) {
        return new UserService(users, mock(DepartmentRepository.class), roles, userRoles, security,
                audit, mock(ObjectProvider.class));
    }

    private static AppUser activeUser(Long id, Department department) {
        AppUser user = mock(AppUser.class);
        when(user.getId()).thenReturn(id);
        when(user.getActive()).thenReturn(true);
        when(user.getDepartment()).thenReturn(department);
        return user;
    }
}
