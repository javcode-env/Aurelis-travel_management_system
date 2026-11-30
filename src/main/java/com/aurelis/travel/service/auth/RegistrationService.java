package com.aurelis.travel.service.auth;

import com.aurelis.travel.dto.auth.RegisterRequest;
import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.UserDtoMapper;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;

@Service
public class RegistrationService {
    private final AppUserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final ObjectProvider<PasswordEncoder> passwordEncoders;
    private final AuditService audit;

    public RegistrationService(AppUserRepository users, RoleRepository roles, UserRoleRepository userRoles,
                               ObjectProvider<PasswordEncoder> passwordEncoders, AuditService audit) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.passwordEncoders = passwordEncoders;
        this.audit = audit;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(email)) throw new DuplicateResourceException("User email", email);
        PasswordEncoder encoder = passwordEncoders.getIfAvailable();
        if (encoder == null) throw new BusinessRuleException("PasswordEncoder bean must be configured before registration is enabled");
        AppUser user = users.save(AppUser.create(email, encoder.encode(request.password()), request.displayName().trim(),
                null, null, LocalDateTime.now()));
        Role employeeRole = roles.findByCode("EMPLOYEE")
                .orElseThrow(() -> new ResourceNotFoundException("Seeded role", "EMPLOYEE"));
        userRoles.save(UserRole.create(user, employeeRole, LocalDateTime.now()));
        audit.recordSystem("USER_REGISTERED", "app_user", user.getId(), null, null, null, null);
        return UserDtoMapper.toResponse(user);
    }
}
