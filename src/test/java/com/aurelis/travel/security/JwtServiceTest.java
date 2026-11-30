package com.aurelis.travel.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {
    private static final String TEST_SECRET = Base64.getEncoder().encodeToString(
            "unit-test-only-signing-key-material-32-bytes".getBytes(java.nio.charset.StandardCharsets.UTF_8));

    @Test
    void createsSignedAccessTokenWithSubjectTimesAndAuthorities() {
        JwtService jwt = jwt(TEST_SECRET, 60);
        var user = User.withUsername("employee@example.test").password("irrelevant")
                .authorities("ROLE_EMPLOYEE", "ROLE_MANAGER").build();

        String token = jwt.generateAccessToken(user);
        var claims = jwt.parseAndValidate(token).getPayload();

        assertEquals("employee@example.test", claims.getSubject());
        assertNotNull(claims.getIssuedAt());
        assertTrue(claims.getExpiration().after(new Date()));
        assertEquals(List.of("ROLE_EMPLOYEE", "ROLE_MANAGER"), claims.get("authorities", List.class));
        assertTrue(jwt.matchesUser(claims, user));
    }

    @Test
    void rejectsTokenSignedByAnotherKey() {
        JwtService issuer = jwt(TEST_SECRET, 60);
        JwtService verifier = jwt(Base64.getEncoder().encodeToString(
                "another-test-only-signing-key-material-32-byte".getBytes(java.nio.charset.StandardCharsets.UTF_8)), 60);
        String token = issuer.generateAccessToken(User.withUsername("x@example.test").password("x")
                .authorities(new SimpleGrantedAuthority("ROLE_EMPLOYEE")).build());

        assertThrows(RuntimeException.class, () -> verifier.parseAndValidate(token));
    }

    @Test
    void rejectsExpiredToken() {
        SecretKey key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(TEST_SECRET));
        String expired = Jwts.builder().subject("employee@example.test")
                .issuedAt(Date.from(Instant.now().minusSeconds(120)))
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(key).compact();

        assertThrows(RuntimeException.class, () -> jwt(TEST_SECRET, 60).parseAndValidate(expired));
    }

    @Test
    void rejectsMalformedToken() {
        assertThrows(RuntimeException.class, () -> jwt(TEST_SECRET, 60).parseAndValidate("not-a-jwt"));
    }

    private static JwtService jwt(String secret, long expiration) {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(secret);
        properties.setAccessTokenExpirationSeconds(expiration);
        return new JwtService(properties);
    }
}
