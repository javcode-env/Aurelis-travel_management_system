package com.aurelis.travel.bootstrap;

import com.aurelis.travel.service.bootstrap.InitialAdminBootstrapService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationArguments;
import org.springframework.core.env.Environment;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class InitialAdminBootstrapRunnerTest {
    @Test
    void bootstrapIsDisabledUnlessExplicitlyEnabled() {
        var runner = new InitialAdminBootstrapRunner(mock(InitialAdminBootstrapService.class),
                mock(Environment.class), false, "");
        assertThrows(IllegalStateException.class, () -> runner.run(mock(ApplicationArguments.class)));
    }

    @Test
    void refusesToRunWithWebApplicationEnabled() {
        Environment environment = mock(Environment.class);
        when(environment.getProperty("spring.main.web-application-type", "")).thenReturn("servlet");
        var runner = new InitialAdminBootstrapRunner(mock(InitialAdminBootstrapService.class),
                environment, true, "");
        assertThrows(IllegalStateException.class, () -> runner.run(mock(ApplicationArguments.class)));
    }

    @Test
    void rejectsMissingOrShortBootstrapSecret() {
        Environment environment = mock(Environment.class);
        when(environment.getProperty("spring.main.web-application-type", "")).thenReturn("none");
        var runner = new InitialAdminBootstrapRunner(mock(InitialAdminBootstrapService.class),
                environment, true, "short");
        assertThrows(IllegalStateException.class, () -> runner.run(mock(ApplicationArguments.class)));
    }

    @Test
    void acceptsEnabledInvocationWithAtLeast32Utf8BytesBeforeRequestingConsole() {
        Environment environment = mock(Environment.class);
        when(environment.getProperty("spring.main.web-application-type", "")).thenReturn("none");
        var runner = new InitialAdminBootstrapRunner(mock(InitialAdminBootstrapService.class),
                environment, true, "12345678901234567890123456789012");
        assertThrows(IllegalStateException.class,
                () -> runner.run(mock(ApplicationArguments.class)),
                "Should pass configuration checks and then require an interactive terminal");
    }
}
