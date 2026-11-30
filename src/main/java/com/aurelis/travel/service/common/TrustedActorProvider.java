package com.aurelis.travel.service.common;

/** Phase 11 integration point. Implement from the authenticated security context; never accept actor IDs from request DTOs. */
public interface TrustedActorProvider {
    Long requireCurrentActorId();
}
