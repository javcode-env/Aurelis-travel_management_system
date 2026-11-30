package com.aurelis.travel.bootstrap;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Supplies password hashing for bootstrap without loading HTTP authentication infrastructure. */
@Configuration
@Profile("initial-admin-bootstrap")
public class BootstrapSecurityConfiguration {
    @Bean
    public PasswordEncoder bootstrapPasswordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
