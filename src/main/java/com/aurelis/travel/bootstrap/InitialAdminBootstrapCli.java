package com.aurelis.travel.bootstrap;

import com.aurelis.travel.AurelisBackendApplication;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.context.ConfigurableApplicationContext;

/** Dedicated maintenance entry point; this launcher cannot start the HTTP backend. */
public final class InitialAdminBootstrapCli {
    private InitialAdminBootstrapCli() {
    }

    public static void main(String[] args) {
        SpringApplication application = new SpringApplication(AurelisBackendApplication.class);
        application.setWebApplicationType(WebApplicationType.NONE);
        application.setAdditionalProfiles("initial-admin-bootstrap");
        application.setDefaultProperties(java.util.Map.of("spring.main.web-application-type", "none"));
        int exitCode;
        try (ConfigurableApplicationContext context = application.run(args)) {
            exitCode = SpringApplication.exit(context);
        }
        if (exitCode != 0) System.exit(exitCode);
    }
}
