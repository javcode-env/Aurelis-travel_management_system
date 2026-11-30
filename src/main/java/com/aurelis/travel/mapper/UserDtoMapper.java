package com.aurelis.travel.mapper;

import com.aurelis.travel.dto.department.DepartmentResponse;
import com.aurelis.travel.dto.department.RoleResponse;
import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Department;
import com.aurelis.travel.entity.Role;

public final class UserDtoMapper {
    private UserDtoMapper() { }
    public static UserResponse toResponse(AppUser user) {
        return user == null ? null : new UserResponse(user.getId(), user.getEmail(), user.getDisplayName(),
                id(user.getDepartment()), id(user.getManagerUser()), user.getActive(), user.getCreatedAt(), user.getUpdatedAt());
    }
    public static DepartmentResponse toResponse(Department department) {
        return department == null ? null : new DepartmentResponse(department.getId(), department.getCode(),
                department.getName(), id(department.getManagerUser()), department.getActive());
    }
    public static RoleResponse toResponse(Role role) {
        return role == null ? null : new RoleResponse(role.getId(), role.getCode());
    }
    private static Long id(AppUser user) { return user == null ? null : user.getId(); }
    private static Long id(Department department) { return department == null ? null : department.getId(); }
}
