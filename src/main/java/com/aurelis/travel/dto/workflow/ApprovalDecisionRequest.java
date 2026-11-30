package com.aurelis.travel.dto.workflow;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Actor identity is resolved by the service from the authenticated principal. */
public record ApprovalDecisionRequest(@NotBlank @Size(max = 30) String status,
                                     @Size(max = 1000) String decisionComment) { }
