package com.aurelis.travel.controller.user;

import com.aurelis.travel.dto.user.RoleAssignmentRequest;
import com.aurelis.travel.service.user.UserService;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.test.web.servlet.MockMvc;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

class AdminRoleControllerTest {
    @Test
    void postsRoleAssignmentToServiceAndReturnsNoContent() throws Exception {
        UserService users = mock(UserService.class);
        MockMvc mvc = standaloneSetup(new AdminRoleController(users)).build();

        mvc.perform(post("/api/v1/admin/users/41/roles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roleCode\":\"MANAGER\"}"))
                .andExpect(status().isNoContent());

        verify(users).assignRole(41L, "MANAGER");
    }

    @Test
    void roleCodesAreValidatedAgainstSupportedBackendRoles() {
        try (var validatorFactory = Validation.buildDefaultValidatorFactory()) {
            var validator = validatorFactory.getValidator();
            assertTrue(validator.validate(new RoleAssignmentRequest("OWNER")).stream()
                    .anyMatch(error -> "roleCode".equals(error.getPropertyPath().toString())));
        }
    }

    @Test
    void endpointDeclaresAdminAuthorization() throws NoSuchMethodException {
        Method method = AdminRoleController.class.getMethod("assignRole", Long.class, RoleAssignmentRequest.class);
        assertEquals("hasRole('ADMIN')", method.getAnnotation(PreAuthorize.class).value());
    }
}
