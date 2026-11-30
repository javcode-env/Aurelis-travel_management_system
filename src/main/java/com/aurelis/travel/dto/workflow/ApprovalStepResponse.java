package com.aurelis.travel.dto.workflow;

import java.time.LocalDateTime;

public record ApprovalStepResponse(Long id, Long travelRequestId, Integer stepOrder, String stage,
                                   Long assignedUserId, Long assignedRoleId, String status,
                                   Long version, Long decisionActorId, LocalDateTime decisionAt,
                                   String decisionComment, String justification) { }
