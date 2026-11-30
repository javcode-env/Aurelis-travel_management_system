package com.aurelis.travel.dto.user;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String email,
        String displayName,
        Long departmentId,
        Long managerUserId,
        Boolean active,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
