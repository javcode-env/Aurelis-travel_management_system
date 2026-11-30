package com.aurelis.travel.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;
import java.util.List;

@Service
public class JwtService {
    private final SecretKey signingKey;
    private final long expirationSeconds;

    public JwtService(JwtProperties properties) {
        try {
            this.signingKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(properties.getSecret()));
        } catch (RuntimeException ex) {
            throw new IllegalStateException("JWT_SECRET must be valid Base64 containing at least 256 bits of key material");
        }
        this.expirationSeconds = properties.getAccessTokenExpirationSeconds();
        if (expirationSeconds <= 0) throw new IllegalStateException("JWT access-token expiration must be positive");
    }

    public String generateAccessToken(UserDetails user) {
        Instant issuedAt = Instant.now();
        List<String> authorities = user.getAuthorities().stream().map(GrantedAuthority::getAuthority).distinct().sorted().toList();
        return Jwts.builder()
                .subject(user.getUsername())
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(issuedAt.plusSeconds(expirationSeconds)))
                .claim("authorities", authorities)
                .signWith(signingKey)
                .compact();
    }

    public Jws<Claims> parseAndValidate(String token) {
        return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token);
    }

    public boolean matchesUser(Claims claims, UserDetails user) {
        return user.getUsername().equals(claims.getSubject())
                && claims.getExpiration() != null
                && claims.getExpiration().after(new Date());
    }

    public long getExpirationSeconds() { return expirationSeconds; }
}
