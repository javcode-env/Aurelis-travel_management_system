package com.aurelis.travel.dto.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** Role assignment accepts only role codes seeded and supported by the application. */
public record RoleAssignmentRequest(
        @NotBlank @Pattern(regexp = "EMPLOYEE|MANAGER|FINANCE|ADMIN") String roleCode
) {
}
