package com.aurelis.travel.controller.user;

import com.aurelis.travel.dto.user.RoleAssignmentRequest;
import com.aurelis.travel.service.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
@Tag(name = "Administrative user provisioning")
@SecurityRequirement(name = "bearerAuth")
public class AdminRoleController {
    private final UserService users;

    public AdminRoleController(UserService users) {
        this.users = users;
    }

    @PostMapping("/{id}/roles")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Assign an additional supported role to an active user (ADMIN only)")
    public ResponseEntity<Void> assignRole(@PathVariable Long id,
                                           @Valid @RequestBody RoleAssignmentRequest request) {
        users.assignRole(id, request.roleCode());
        return ResponseEntity.noContent().build();
    }
}
