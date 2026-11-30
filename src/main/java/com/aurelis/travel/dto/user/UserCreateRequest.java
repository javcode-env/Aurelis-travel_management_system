package com.aurelis.travel.dto.user;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** User provisioning input; role assignment is intentionally handled separately. */
public record UserCreateRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank String password,
        @NotBlank @Size(max = 150) String displayName,
        @Positive Long departmentId,
        @Positive Long managerUserId
) {
}
