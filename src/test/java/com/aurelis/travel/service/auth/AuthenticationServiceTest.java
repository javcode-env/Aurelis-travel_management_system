package com.aurelis.travel.service.auth;

import com.aurelis.travel.dto.auth.LoginRequest;
import com.aurelis.travel.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthenticationServiceTest {
    @Test
    void normalizesEmailAndReturnsAccessTokenWithoutRefreshToken() {
        AuthenticationManager manager = mock(AuthenticationManager.class);
        JwtService jwt = mock(JwtService.class);
        var principal = User.withUsername("employee@example.test").password("hash")
                .authorities(new SimpleGrantedAuthority("ROLE_EMPLOYEE")).build();
        when(manager.authenticate(any(Authentication.class)))
                .thenReturn(UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
        when(jwt.generateAccessToken(principal)).thenReturn("access-token");
        when(jwt.getExpirationSeconds()).thenReturn(900L);

        var response = new AuthenticationService(manager, jwt)
                .authenticate(new LoginRequest(" Employee@Example.Test ", "raw-password"));

        assertEquals("access-token", response.accessToken());
        assertNull(response.refreshToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(900L, response.expiresInSeconds());
        var captor = org.mockito.ArgumentCaptor.forClass(Authentication.class);
        verify(manager).authenticate(captor.capture());
        assertEquals("employee@example.test", captor.getValue().getPrincipal());
        assertEquals("raw-password", captor.getValue().getCredentials());
    }

    @Test
    void rejectsInvalidCredentialsWithoutIssuingToken() {
        AuthenticationManager manager = mock(AuthenticationManager.class);
        JwtService jwt = mock(JwtService.class);
        when(manager.authenticate(any())).thenThrow(new BadCredentialsException("details must not escape"));

        assertThrows(BadCredentialsException.class,
                () -> new AuthenticationService(manager, jwt).authenticate(new LoginRequest("x@example.test", "wrong")));
        verifyNoInteractions(jwt);
    }
}
