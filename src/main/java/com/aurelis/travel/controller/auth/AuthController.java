package com.aurelis.travel.controller.auth;

import com.aurelis.travel.dto.auth.LoginRequest;
import com.aurelis.travel.dto.auth.LoginResponse;
import com.aurelis.travel.dto.auth.RegisterRequest;
import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.service.auth.AuthenticationService;
import com.aurelis.travel.service.auth.RegistrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.context.annotation.Profile;

@RestController
@Profile("!initial-admin-bootstrap")
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication")
public class AuthController {
    private final AuthenticationService authentication;
    private final RegistrationService registration;

    public AuthController(AuthenticationService authentication, RegistrationService registration) {
        this.authentication = authentication; this.registration = registration;
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate and issue an access token")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authentication.authenticate(request));
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new employee account")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(registration.register(request));
    }
}
