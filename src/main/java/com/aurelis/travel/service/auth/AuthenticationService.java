package com.aurelis.travel.service.auth;

import com.aurelis.travel.dto.auth.LoginRequest;
import com.aurelis.travel.dto.auth.LoginResponse;
import com.aurelis.travel.exception.UnauthorizedOperationException;
import com.aurelis.travel.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@Profile("!initial-admin-bootstrap")
public class AuthenticationService {
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthenticationService(AuthenticationManager authenticationManager, JwtService jwtService) {
        this.authenticationManager = authenticationManager; this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public LoginResponse authenticate(LoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email, request.password()));
        } catch (AuthenticationException ex) {
            throw new BadCredentialsException("Invalid email or password");
        }
        if (!(authentication.getPrincipal() instanceof UserDetails principal) || !principal.isEnabled())
            throw new UnauthorizedOperationException("Account is not permitted to authenticate");
        String accessToken = jwtService.generateAccessToken(principal);
        return new LoginResponse(accessToken, null, "Bearer", jwtService.getExpirationSeconds());
    }
}
