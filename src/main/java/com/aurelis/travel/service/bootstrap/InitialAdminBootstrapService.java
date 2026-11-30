package com.aurelis.travel.service.bootstrap;

import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.exception.DuplicateResourceException;
import com.aurelis.travel.exception.ResourceNotFoundException;
import com.aurelis.travel.mapper.UserDtoMapper;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.AuditEventRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.regex.Pattern;

/** Transactional persistence for the one-time, operator-run initial Admin bootstrap. */
@Service
public class InitialAdminBootstrapService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final AppUserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final AuditEventRepository auditEvents;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;

    public InitialAdminBootstrapService(AppUserRepository users, RoleRepository roles,
                                        UserRoleRepository userRoles, PasswordEncoder passwordEncoder,
                                        AuditService audit, AuditEventRepository auditEvents) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.auditEvents = auditEvents;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public boolean isAvailable() {
        return userRoles.countByRole_Code("ADMIN") == 0
                && !auditEvents.existsByEventTypeAndEntityType("INITIAL_ADMIN_BOOTSTRAPPED", "app_user");
    }

    @Transactional
    public UserResponse bootstrap(String rawEmail, String password, String displayName) {
        Role administratorRole = roles.findByCodeForUpdate("ADMIN")
                .orElseThrow(() -> new ResourceNotFoundException("Role", "ADMIN"));
        if (userRoles.countByRole_Code("ADMIN") != 0
                || auditEvents.existsByEventTypeAndEntityType("INITIAL_ADMIN_BOOTSTRAPPED", "app_user"))
            throw new BusinessRuleException("Initial Admin bootstrap is permanently unavailable after an ADMIN role has been assigned");

        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        String name = displayName == null ? "" : displayName.trim();
        validateInput(email, password, name);
        if (users.existsByEmail(email)) throw new DuplicateResourceException("User email", email);

        LocalDateTime now = LocalDateTime.now();
        AppUser administrator = users.save(AppUser.create(email, passwordEncoder.encode(password), name,
                null, null, now));
        userRoles.save(UserRole.create(administrator, administratorRole, now));
        audit.recordSystem("INITIAL_ADMIN_BOOTSTRAPPED", "app_user", administrator.getId(),
                null, "ADMIN", null, null);
        return UserDtoMapper.toResponse(administrator);
    }

    private static void validateInput(String email, String password, String displayName) {
        if (email.length() > 254 || !EMAIL.matcher(email).matches())
            throw new BusinessRuleException("A valid email address is required for initial Admin bootstrap");
        if (displayName.isBlank() || displayName.length() > 150)
            throw new BusinessRuleException("Display name must contain between 1 and 150 characters");
        if (password == null || password.length() < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new BusinessRuleException("Bootstrap password must be at least 12 characters and no more than 72 UTF-8 bytes");
    }
}
