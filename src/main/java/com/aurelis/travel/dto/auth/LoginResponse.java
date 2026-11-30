package com.aurelis.travel.dto.auth;

public record LoginResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        Long expiresInSeconds
) {
}
