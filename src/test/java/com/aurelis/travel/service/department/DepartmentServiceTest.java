package com.aurelis.travel.service.department;

import com.aurelis.travel.dto.department.DepartmentRequest;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Department;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DepartmentServiceTest {
    @Test
    void createsDepartmentWithNormalizedCode() {
        DepartmentRepository departments = mock(DepartmentRepository.class);
        when(departments.findByCode("ENGINEERING")).thenReturn(Optional.empty());
        when(departments.save(any(Department.class))).thenAnswer(call -> call.getArgument(0));
        var service = new DepartmentService(departments, mock(AppUserRepository.class), mock(UserRoleRepository.class),
                mock(ServiceSecurityContext.class), mock(AuditService.class));

        var response = service.create(new DepartmentRequest(" engineering ", "Engineering", null, null));

        var saved = org.mockito.ArgumentCaptor.forClass(Department.class);
        verify(departments).save(saved.capture());
        assertEquals("ENGINEERING", saved.getValue().getCode());
        assertTrue(saved.getValue().getActive());
        assertEquals("ENGINEERING", response.code());
    }

    @Test
    void rejectsDuplicateDepartmentCode() {
        DepartmentRepository departments = mock(DepartmentRepository.class);
        when(departments.findByCode("OPS")).thenReturn(Optional.of(mock(Department.class)));
        var service = new DepartmentService(departments, mock(AppUserRepository.class), mock(UserRoleRepository.class),
                mock(ServiceSecurityContext.class), mock(AuditService.class));
        assertThrows(DuplicateResourceException.class,
                () -> service.create(new DepartmentRequest("ops", "Operations", null, true)));
        verify(departments, never()).save(any());
    }

    @Test
    void listsOnlyActiveDepartmentsWithRequestedPage() {
        DepartmentRepository departments = mock(DepartmentRepository.class);
        PageRequest page = PageRequest.of(0, 10);
        when(departments.findByActive(true, page)).thenReturn(new PageImpl<>(List.of()));
        var result = new DepartmentService(departments, mock(AppUserRepository.class), mock(UserRoleRepository.class),
                mock(ServiceSecurityContext.class), mock(AuditService.class)).listActive(page);
        assertTrue(result.isEmpty());
        verify(departments).findByActive(true, page);
    }

    @Test
    void rejectsDepartmentManagerWithoutManagerRole() {
        DepartmentRepository departments = mock(DepartmentRepository.class);
        AppUserRepository users = mock(AppUserRepository.class);
        UserRoleRepository userRoles = mock(UserRoleRepository.class);
        AppUser user = mock(AppUser.class);
        when(departments.findByCode("OPERATIONS")).thenReturn(Optional.empty());
        when(users.findById(17L)).thenReturn(Optional.of(user));
        when(user.getActive()).thenReturn(true);
        when(userRoles.existsById_UserIdAndRole_Code(17L, "MANAGER")).thenReturn(false);
        var service = new DepartmentService(departments, users, userRoles,
                mock(ServiceSecurityContext.class), mock(AuditService.class));

        assertThrows(BusinessRuleException.class,
                () -> service.create(new DepartmentRequest("OPERATIONS", "Operations", 17L, true)));
        verify(departments, never()).save(any());
    }
}
