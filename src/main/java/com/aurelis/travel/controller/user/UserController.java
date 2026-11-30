package com.aurelis.travel.controller.user;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.user.UserResponse;
import com.aurelis.travel.dto.user.UserCreateRequest;
import com.aurelis.travel.dto.user.UserUpdateRequest;
import com.aurelis.travel.service.user.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users")
@SecurityRequirement(name = "bearerAuth")
public class UserController {
    private final UserService users;
    public UserController(UserService users) { this.users = users; }

    @GetMapping("/me")
    @Operation(summary = "Get the authenticated user's profile")
    public ResponseEntity<UserResponse> me() { return ResponseEntity.ok(users.myProfile()); }

    @PatchMapping("/me")
    @Operation(summary = "Update the authenticated user's profile")
    public ResponseEntity<UserResponse> updateMe(@Valid @RequestBody UserUpdateRequest request) {
        return ResponseEntity.ok(users.updateMyProfile(request));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a profile owned by the current user or an administrator")
    public ResponseEntity<UserResponse> get(@PathVariable Long id) {
        UserResponse ownProfile = users.myProfile();
        return ResponseEntity.ok(ownProfile.id().equals(id) ? ownProfile : users.getProfileForAdministrator(id));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List users in a department (ADMIN only)")
    public ResponseEntity<PageResponse<UserResponse>> list(@RequestParam Long departmentId, Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(users.findByDepartment(departmentId, pageable)));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Provision an employee (ADMIN only; roles are not client-selectable)")
    public ResponseEntity<UserResponse> provision(@Valid @RequestBody UserCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(users.createUser(request));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update employee profile and department/manager assignment (ADMIN only)")
    public ResponseEntity<UserResponse> updateAdministration(@PathVariable Long id, @Valid @RequestBody UserUpdateRequest request) {
        return ResponseEntity.ok(users.updateUserAdministration(id, request));
    }
}
