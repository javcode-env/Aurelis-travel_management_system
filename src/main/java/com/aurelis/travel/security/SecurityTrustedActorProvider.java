package com.aurelis.travel.security;

import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.service.common.TrustedActorProvider;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Component
public class SecurityTrustedActorProvider implements TrustedActorProvider {
    private final AppUserRepository users;

    public SecurityTrustedActorProvider(AppUserRepository users) { this.users = users; }

    @Override
    @Transactional(readOnly = true)
    public Long requireCurrentActorId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || authentication instanceof AnonymousAuthenticationToken)
            throw new UnauthorizedOperationException("Authentication is required");
        Object principal = authentication.getPrincipal();
        if (!(principal instanceof UserDetails details)) throw new UnauthorizedOperationException("Authenticated principal is invalid");
        String email = details.getUsername().trim().toLowerCase(Locale.ROOT);
        AppUser user = users.findByEmail(email).orElseThrow(() -> new UnauthorizedOperationException("Authenticated user no longer exists"));
        if (!Boolean.TRUE.equals(user.getActive())) throw new UnauthorizedOperationException("Inactive users cannot perform operations");
        return user.getId();
    }
}
