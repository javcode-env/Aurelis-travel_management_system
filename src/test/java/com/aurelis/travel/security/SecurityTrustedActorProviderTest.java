package com.aurelis.travel.security;

import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.repository.AppUserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityTrustedActorProviderTest {
    @AfterEach void clearContext() { SecurityContextHolder.clearContext(); }

    @Test
    void resolvesActorFromAuthenticatedPrincipalAndRejectsInactiveAccount() {
        AppUserRepository users = mock(AppUserRepository.class);
        AppUser user = mock(AppUser.class);
        when(users.findByEmail("user@example.test")).thenReturn(Optional.of(user));
        when(user.getActive()).thenReturn(true);
        when(user.getId()).thenReturn(72L);
        setPrincipal(" User@Example.Test ");
        assertEquals(72L, new SecurityTrustedActorProvider(users).requireCurrentActorId());

        when(user.getActive()).thenReturn(false);
        assertThrows(RuntimeException.class, () -> new SecurityTrustedActorProvider(users).requireCurrentActorId());
    }

    @Test
    void rejectsMissingAuthentication() {
        SecurityContextHolder.clearContext();
        assertThrows(RuntimeException.class, () -> new SecurityTrustedActorProvider(mock(AppUserRepository.class)).requireCurrentActorId());
    }

    private static void setPrincipal(String email) {
        var principal = User.withUsername(email).password("unused").authorities("ROLE_EMPLOYEE").build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
    }
}
