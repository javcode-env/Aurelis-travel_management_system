package com.aurelis.travel.security;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "aurelis.jwt")
public class JwtProperties {
    @NotBlank
    private String secret;
    @Positive
    private long accessTokenExpirationSeconds = 900;

    public String getSecret() { return secret; }
    public void setSecret(String secret) { this.secret = secret; }
    public long getAccessTokenExpirationSeconds() { return accessTokenExpirationSeconds; }
    public void setAccessTokenExpirationSeconds(long value) { this.accessTokenExpirationSeconds = value; }
}
