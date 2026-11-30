package com.aurelis.travel.dto.expensepolicy;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ExpensePolicyCreateRequest(@NotBlank @Size(max = 150) String name, Long departmentId) { }
