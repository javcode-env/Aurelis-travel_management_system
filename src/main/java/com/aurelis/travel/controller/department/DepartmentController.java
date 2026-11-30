package com.aurelis.travel.controller.department;

import com.aurelis.travel.common.PageResponse;
import com.aurelis.travel.dto.department.DepartmentRequest;
import com.aurelis.travel.dto.department.DepartmentResponse;
import com.aurelis.travel.service.department.DepartmentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/departments")
@Tag(name = "Departments")
@SecurityRequirement(name = "bearerAuth")
public class DepartmentController {
    private final DepartmentService departments;
    public DepartmentController(DepartmentService departments) { this.departments = departments; }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a department (ADMIN only)")
    public ResponseEntity<DepartmentResponse> create(@Valid @RequestBody DepartmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(departments.create(request));
    }

    @GetMapping
    @Operation(summary = "List active departments")
    public ResponseEntity<PageResponse<DepartmentResponse>> list(Pageable pageable) {
        return ResponseEntity.ok(PageResponse.from(departments.listActive(pageable)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a department")
    public ResponseEntity<DepartmentResponse> get(@PathVariable Long id) { return ResponseEntity.ok(departments.get(id)); }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update a department (ADMIN only)")
    public ResponseEntity<DepartmentResponse> update(@PathVariable Long id, @Valid @RequestBody DepartmentRequest request) {
        return ResponseEntity.ok(departments.update(id, request));
    }
}
