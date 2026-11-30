package com.aurelis.travel.service.department;

import com.aurelis.travel.dto.department.DepartmentRequest;
import com.aurelis.travel.dto.department.DepartmentResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Department;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.UserDtoMapper;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.regex.Pattern;

@Service
public class DepartmentService {
    private static final Pattern CODE = Pattern.compile("[A-Z0-9][A-Z0-9_-]{0,29}");
    private final DepartmentRepository departments;
    private final AppUserRepository users;
    private final UserRoleRepository userRoles;
    private final ServiceSecurityContext security;
    private final AuditService audit;

    public DepartmentService(DepartmentRepository departments, AppUserRepository users, UserRoleRepository userRoles,
                             ServiceSecurityContext security, AuditService audit) {
        this.departments = departments; this.users = users; this.userRoles = userRoles;
        this.security = security; this.audit = audit;
    }

    @Transactional
    public DepartmentResponse create(DepartmentRequest request) {
        security.requireAdministrator();
        String code = normalizeCode(request.code());
        if (departments.findByCode(code).isPresent()) throw new DuplicateResourceException("Department code", code);
        AppUser manager = manager(request.managerUserId(), null);
        Department saved = departments.save(Department.create(code, request.name().trim(), manager,
                request.active() == null ? true : request.active()));
        audit.recordCurrentActor("DEPARTMENT_CREATED", "department", saved.getId(), null, null, null, null);
        return UserDtoMapper.toResponse(saved);
    }

    @Transactional
    public DepartmentResponse update(Long id, DepartmentRequest request) {
        security.requireAdministrator();
        Department department = departments.findById(id).orElseThrow(() -> new ResourceNotFoundException("Department", id));
        String code = normalizeCode(request.code());
        departments.findByCode(code).filter(other -> !other.getId().equals(id))
                .ifPresent(other -> { throw new DuplicateResourceException("Department code", code); });
        department.setCode(code);
        department.setName(request.name().trim());
        department.setManagerUser(manager(request.managerUserId(), department.getId()));
        if (request.active() != null) department.setActive(request.active());
        audit.recordCurrentActor("DEPARTMENT_UPDATED", "department", id, null, null, null, null);
        return UserDtoMapper.toResponse(department);
    }

    @Transactional(readOnly = true)
    public DepartmentResponse get(Long id) {
        return UserDtoMapper.toResponse(departments.findById(id).orElseThrow(() -> new ResourceNotFoundException("Department", id)));
    }

    @Transactional(readOnly = true)
    public Page<DepartmentResponse> listActive(Pageable pageable) {
        return departments.findByActive(true, pageable).map(UserDtoMapper::toResponse);
    }

    private AppUser manager(Long id, Long departmentId) {
        if (id == null) return null;
        AppUser manager = users.findById(id).orElseThrow(() -> new ResourceNotFoundException("Manager", id));
        if (!Boolean.TRUE.equals(manager.getActive())) throw new BusinessRuleException("Inactive users cannot manage a department");
        if (!userRoles.existsById_UserIdAndRole_Code(id, "MANAGER"))
            throw new BusinessRuleException("A department manager must hold the MANAGER role");
        if (departmentId != null && (manager.getDepartment() == null
                || !departmentId.equals(manager.getDepartment().getId())))
            throw new BusinessRuleException("A department manager must belong to that department");
        return manager;
    }
    private String normalizeCode(String raw) {
        String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!CODE.matcher(code).matches()) throw new BusinessRuleException("Department code must use uppercase letters, digits, underscores, or hyphens");
        return code;
    }
}
