package com.aurelis.travel.controller.auth;

import com.aurelis.travel.common.GlobalExceptionHandler;
import com.aurelis.travel.dto.auth.LoginRequest;
import com.aurelis.travel.dto.auth.LoginResponse;
import com.aurelis.travel.service.auth.AuthenticationService;
import com.aurelis.travel.service.auth.RegistrationService;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthControllerTest {
    private static final LocalValidatorFactoryBean VALIDATOR = new LocalValidatorFactoryBean();
    private MockMvc mvc;
    private AuthenticationService authentication;

    @BeforeAll
    static void initializeValidator() { VALIDATOR.afterPropertiesSet(); }

    @BeforeEach
    void setUp() {
        authentication = mock(AuthenticationService.class);
        mvc = MockMvcBuilders.standaloneSetup(new AuthController(authentication, mock(RegistrationService.class)))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setValidator(VALIDATOR)
                .build();
    }

    @AfterAll
    static void closeValidator() { VALIDATOR.destroy(); }

    @Test
    void loginReturnsBearerTokenResponse() throws Exception {
        when(authentication.authenticate(any(LoginRequest.class)))
                .thenReturn(new LoginResponse("opaque-test-token", null, "Bearer", 900L));
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"employee@example.test\",\"password\":\"safe-test-password\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("opaque-test-token"))
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.refreshToken").doesNotExist());
    }

    @Test
    void invalidLoginRequestReturnsConsistentValidationError() throws Exception {
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"bad\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/login"))
                .andExpect(jsonPath("$.message").isNotEmpty());
        verifyNoInteractions(authentication);
    }
}
