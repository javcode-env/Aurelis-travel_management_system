package com.aurelis.travel.security;

import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class DatabaseUserDetailsService implements UserDetailsService {
    private static final Set<String> SUPPORTED_ROLE_CODES = Set.of("EMPLOYEE", "MANAGER", "FINANCE", "ADMIN");
    private final AppUserRepository users;
    private final UserRoleRepository userRoles;

    public DatabaseUserDetailsService(AppUserRepository users, UserRoleRepository userRoles) {
        this.users = users; this.userRoles = userRoles;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        String email = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        var user = users.findByEmail(email).orElseThrow(() -> new UsernameNotFoundException("Invalid email or password"));
        if (!Boolean.TRUE.equals(user.getActive())) throw new DisabledException("Account is inactive");
        Set<String> codes = userRoles.findById_UserId(user.getId(), PageRequest.of(0, 100)).getContent().stream()
                .map(UserRole::getRole).filter(java.util.Objects::nonNull).map(role -> role.getCode())
                .collect(Collectors.toSet());
        if (codes.isEmpty() || !SUPPORTED_ROLE_CODES.containsAll(codes))
            throw new DisabledException("Account authorities are unavailable");
        String[] authorities = codes.stream().map(code -> "ROLE_" + code).sorted().toArray(String[]::new);
        return User.withUsername(email).password(user.getPasswordHash()).authorities(authorities).build();
    }
}
