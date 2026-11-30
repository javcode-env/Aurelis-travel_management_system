package com.aurelis.travel.bootstrap;

import com.aurelis.travel.service.bootstrap.InitialAdminBootstrapService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.regex.Pattern;

/** Runs only from the dedicated non-web CLI profile; it never exposes an HTTP bootstrap route. */
@Component
@Profile("initial-admin-bootstrap")
public class InitialAdminBootstrapRunner implements ApplicationRunner {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final InitialAdminBootstrapService bootstrap;
    private final Environment environment;
    private final boolean explicitlyEnabled;
    private final String configuredSecret;

    public InitialAdminBootstrapRunner(InitialAdminBootstrapService bootstrap, Environment environment,
                                       @Value("${AURELIS_ADMIN_BOOTSTRAP_ENABLED:false}") boolean explicitlyEnabled,
                                       @Value("${AURELIS_ADMIN_BOOTSTRAP_SECRET:}") String configuredSecret) {
        this.bootstrap = bootstrap;
        this.environment = environment;
        this.explicitlyEnabled = explicitlyEnabled;
        this.configuredSecret = configuredSecret;
    }

    @Override
    public void run(ApplicationArguments args) {
        requireSafeInvocation();
        java.io.Console console = System.console();
        if (console == null)
            throw new IllegalStateException("Initial Admin bootstrap requires an interactive terminal with hidden password input");
        if (!bootstrap.isAvailable())
            throw new IllegalStateException("Initial Admin bootstrap is permanently unavailable because an ADMIN role is already assigned");

        char[] suppliedSecret = console.readPassword("Bootstrap authorization secret: ");
        if (suppliedSecret == null || !matchesSecret(suppliedSecret, configuredSecret)) {
            if (suppliedSecret != null) Arrays.fill(suppliedSecret, '\0');
            throw new IllegalStateException("Bootstrap authorization failed");
        }
        Arrays.fill(suppliedSecret, '\0');

        String email = console.readLine("Initial Admin email: ");
        String displayName = console.readLine("Initial Admin display name: ");
        if (email == null || !EMAIL.matcher(email.trim()).matches())
            throw new IllegalArgumentException("A valid email address is required");
        if (displayName == null || displayName.isBlank() || displayName.trim().length() > 150)
            throw new IllegalArgumentException("Display name must contain between 1 and 150 characters");

        char[] password = console.readPassword("Initial Admin password (12+ characters): ");
        char[] confirmation = console.readPassword("Confirm initial Admin password: ");
        try {
            if (password == null || confirmation == null || !Arrays.equals(password, confirmation))
                throw new IllegalArgumentException("The passwords did not match");
            byte[] passwordBytes = utf8(password);
            try {
                if (password.length < 12 || passwordBytes.length > 72)
                    throw new IllegalArgumentException("Bootstrap password must be at least 12 characters and no more than 72 UTF-8 bytes");
            } finally {
                Arrays.fill(passwordBytes, (byte) 0);
            }
            bootstrap.bootstrap(email, new String(password), displayName);
            console.printf("Initial Administrator provisioned successfully. No credential values were displayed.%n");
        } finally {
            if (password != null) Arrays.fill(password, '\0');
            if (confirmation != null) Arrays.fill(confirmation, '\0');
        }
    }

    private void requireSafeInvocation() {
        if (!explicitlyEnabled)
            throw new IllegalStateException("Bootstrap is disabled. Set AURELIS_ADMIN_BOOTSTRAP_ENABLED=true for this one-time CLI invocation");
        if (!"none".equalsIgnoreCase(environment.getProperty("spring.main.web-application-type", "")))
            throw new IllegalStateException("Initial Admin bootstrap must run with spring.main.web-application-type=none");
        if (configuredSecret == null)
            throw new IllegalStateException("AURELIS_ADMIN_BOOTSTRAP_SECRET must be configured with at least 32 UTF-8 bytes");
        byte[] secretBytes = utf8(configuredSecret);
        try {
            if (secretBytes.length < 32)
                throw new IllegalStateException("AURELIS_ADMIN_BOOTSTRAP_SECRET must be configured with at least 32 UTF-8 bytes");
        } finally {
            Arrays.fill(secretBytes, (byte) 0);
        }
    }

    private static boolean matchesSecret(char[] supplied, String expected) {
        byte[] suppliedBytes = utf8(supplied);
        byte[] expectedBytes = utf8(expected);
        try {
            return MessageDigest.isEqual(suppliedBytes, expectedBytes);
        } finally {
            Arrays.fill(suppliedBytes, (byte) 0);
            Arrays.fill(expectedBytes, (byte) 0);
        }
    }

    private static byte[] utf8(char[] value) {
        ByteBuffer encoded = StandardCharsets.UTF_8.encode(CharBuffer.wrap(value));
        byte[] bytes = new byte[encoded.remaining()];
        encoded.get(bytes);
        return bytes;
    }

    private static byte[] utf8(String value) {
        ByteBuffer encoded = StandardCharsets.UTF_8.encode(value);
        byte[] bytes = new byte[encoded.remaining()];
        encoded.get(bytes);
        return bytes;
    }
}
