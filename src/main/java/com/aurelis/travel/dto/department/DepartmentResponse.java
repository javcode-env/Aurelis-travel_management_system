package com.aurelis.travel.dto.department;

public record DepartmentResponse(
        Long id,
        String code,
        String name,
        Long managerUserId,
        Boolean active
) {
}
