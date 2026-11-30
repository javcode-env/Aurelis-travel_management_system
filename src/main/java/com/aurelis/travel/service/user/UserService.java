package com.aurelis.travel.service.user;

import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.dto.user.UserUpdateRequest;
import com.aurelis.travel.dto.user.UserCreateRequest;
import com.aurelis.travel.dto.department.RoleResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.entity.UserRoleId;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.UserDtoMapper;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.DepartmentRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;

@Service
public class UserService {
    private final AppUserRepository users;
    private final DepartmentRepository departments;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final ServiceSecurityContext security;
    private final AuditService audit;
    private final ObjectProvider<PasswordEncoder> passwordEncoders;

    public UserService(AppUserRepository users, DepartmentRepository departments, RoleRepository roles,
                       UserRoleRepository userRoles, ServiceSecurityContext security, AuditService audit,
                       ObjectProvider<PasswordEncoder> passwordEncoders) {
        this.users = users; this.departments = departments; this.roles = roles; this.userRoles = userRoles;
        this.security = security; this.audit = audit; this.passwordEncoders = passwordEncoders;
    }

    @Transactional(readOnly = true)
    public UserResponse myProfile() { return getProfile(security.requireActorId()); }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long id) {
        Long actorId = security.requireActorId();
        if (!actorId.equals(id)) throw new com.aurelis.travel.exception.UnauthorizedOperationException("Users may retrieve only their own profile");
        return UserDtoMapper.toResponse(users.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id)));
    }

    @Transactional(readOnly = true)
    public UserResponse getProfileForAdministrator(Long id) {
        security.requireAdministrator();
        return UserDtoMapper.toResponse(users.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id)));
    }

    @Transactional
    public UserResponse updateMyProfile(UserUpdateRequest request) {
        Long actorId = security.requireActorId();
        AppUser user = users.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("User", actorId));
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        users.findByEmail(email).filter(existing -> !existing.getId().equals(actorId))
                .ifPresent(existing -> { throw new DuplicateResourceException("User email", email); });
        user.setEmail(email);
        user.setDisplayName(request.displayName().trim());
        Long currentDepartmentId = user.getDepartment() == null ? null : user.getDepartment().getId();
        Long currentManagerId = user.getManagerUser() == null ? null : user.getManagerUser().getId();
        if (!java.util.Objects.equals(currentDepartmentId, request.departmentId())
                || !java.util.Objects.equals(currentManagerId, request.managerUserId()))
            throw new com.aurelis.travel.exception.UnauthorizedOperationException("Department and manager assignments require an administrative operation");
        if (request.active() != null && !request.active().equals(user.getActive()))
            throw new BusinessRuleException("Account activation is restricted to administrative operations");
        user.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("USER_PROFILE_UPDATED", "app_user", actorId, null, null, null, null);
        return UserDtoMapper.toResponse(user);
    }

    @Transactional
    public UserResponse createUser(UserCreateRequest request) {
        security.requireAdministrator();
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(email)) throw new DuplicateResourceException("User email", email);
        PasswordEncoder encoder = passwordEncoders.getIfAvailable();
        if (encoder == null) throw new BusinessRuleException("PasswordEncoder bean must be configured before user provisioning is enabled");
        var department = request.departmentId() == null ? null : departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        validateDepartment(department);
        AppUser manager = request.managerUserId() == null ? null : users.findById(request.managerUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Manager", request.managerUserId()));
        validateManager(manager, department, null);
        AppUser user = users.save(AppUser.create(email, encoder.encode(request.password()), request.displayName().trim(),
                department, manager, LocalDateTime.now()));
        Role employeeRole = roles.findByCode("EMPLOYEE").orElseThrow(() -> new ResourceNotFoundException("Role", "EMPLOYEE"));
        userRoles.save(UserRole.create(user, employeeRole, LocalDateTime.now()));
        audit.recordCurrentActor("USER_CREATED", "app_user", user.getId(), null, null, null, null);
        return UserDtoMapper.toResponse(user);
    }

    @Transactional
    public UserResponse updateUserAdministration(Long id, UserUpdateRequest request) {
        security.requireAdministrator();
        if (Boolean.FALSE.equals(request.active())) lockAdministratorRole();
        AppUser user = users.findByIdForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
        if (Boolean.FALSE.equals(request.active())) ensureNotLastActiveAdministrator(user);
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        users.findByEmail(email).filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> { throw new DuplicateResourceException("User email", email); });
        var department = request.departmentId() == null ? null : departments.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department", request.departmentId()));
        validateDepartment(department);
        AppUser manager = request.managerUserId() == null ? null : users.findById(request.managerUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Manager", request.managerUserId()));
        validateManager(manager, department, id);
        user.setEmail(email); user.setDisplayName(request.displayName().trim());
        user.setDepartment(department); user.setManagerUser(manager);
        if (request.active() != null) user.setActive(request.active());
        user.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("USER_ADMIN_UPDATED", "app_user", id, null, null, null, null);
        return UserDtoMapper.toResponse(user);
    }

    @Transactional
    public UserResponse setActive(Long userId, boolean active) {
        security.requireAdministrator();
        if (!active) lockAdministratorRole();
        AppUser user = users.findByIdForUpdate(userId).orElseThrow(() -> new ResourceNotFoundException("User", userId));
        if (!active) ensureNotLastActiveAdministrator(user);
        user.setActive(active);
        user.setUpdatedAt(LocalDateTime.now());
        audit.recordCurrentActor("USER_ACTIVATION_CHANGED", "app_user", userId, null, null, null, null);
        return UserDtoMapper.toResponse(user);
    }

    @Transactional
    public void assignRole(Long userId, String roleCode) {
        security.requireAdministrator();
        String normalizedRoleCode = roleCode == null ? "" : roleCode.trim().toUpperCase(Locale.ROOT);
        if (!java.util.Set.of("EMPLOYEE", "MANAGER", "FINANCE", "ADMIN").contains(normalizedRoleCode))
            throw new BusinessRuleException("Role code is not supported");
        Role role = "ADMIN".equals(normalizedRoleCode)
                ? roles.findByCodeForUpdate(normalizedRoleCode).orElseThrow(() -> new ResourceNotFoundException("Role", normalizedRoleCode))
                : roles.findByCode(normalizedRoleCode).orElseThrow(() -> new ResourceNotFoundException("Role", normalizedRoleCode));
        AppUser user = users.findByIdForUpdate(userId).orElseThrow(() -> new ResourceNotFoundException("User", userId));
        if (!Boolean.TRUE.equals(user.getActive()))
            throw new BusinessRuleException("Roles cannot be assigned to an inactive account");
        if ("MANAGER".equals(normalizedRoleCode)) {
            var department = user.getDepartment();
            if (department == null || !Boolean.TRUE.equals(department.getActive()))
                throw new BusinessRuleException("A Manager must be assigned to an active department before the Manager role is granted");
        }
        UserRoleId id = new UserRoleId(userId, role.getId());
        if (!userRoles.existsById(id)) {
            userRoles.save(UserRole.create(user, role, LocalDateTime.now()));
            audit.recordCurrentActor("USER_ROLE_ASSIGNED", "app_user", userId, null, normalizedRoleCode, null, null);
        }
    }

    @Transactional(readOnly = true)
    public RoleResponse findRole(String roleCode) {
        security.requireAdministrator();
        return UserDtoMapper.toResponse(roles.findByCode(roleCode)
                .orElseThrow(() -> new ResourceNotFoundException("Role", roleCode)));
    }

    private void validateManager(AppUser manager, com.aurelis.travel.entity.Department department, Long userId) {
        if (manager == null) return;
        if (!Boolean.TRUE.equals(manager.getActive())) throw new BusinessRuleException("Inactive users cannot be assigned as managers");
        if (!userRoles.existsById_UserIdAndRole_Code(manager.getId(), "MANAGER"))
            throw new BusinessRuleException("Assigned user must hold the MANAGER role");
        if (userId != null && manager.getId().equals(userId)) throw new BusinessRuleException("A user cannot manage themselves");
        if (department == null || manager.getDepartment() == null || !department.getId().equals(manager.getDepartment().getId()))
            throw new BusinessRuleException("A manager must belong to the user's department");
    }

    private static void validateDepartment(com.aurelis.travel.entity.Department department) {
        if (department != null && !Boolean.TRUE.equals(department.getActive()))
            throw new BusinessRuleException("Inactive departments cannot be assigned to an employee");
    }

    private void lockAdministratorRole() {
        roles.findByCodeForUpdate("ADMIN")
                .orElseThrow(() -> new ResourceNotFoundException("Role", "ADMIN"));
    }

    private void ensureNotLastActiveAdministrator(AppUser user) {
        if (Boolean.TRUE.equals(user.getActive())
                && userRoles.existsById_UserIdAndRole_Code(user.getId(), "ADMIN")
                && users.countActiveAdministratorAssignments() <= 1) {
            throw new BusinessRuleException("The last active Administrator cannot be deactivated");
        }
    }

    @Transactional(readOnly = true)
    public Page<UserResponse> findByDepartment(Long departmentId, Pageable pageable) {
        security.requireAdministrator();
        return users.findByDepartment_IdAndActive(departmentId, true, pageable).map(UserDtoMapper::toResponse);
    }
}
