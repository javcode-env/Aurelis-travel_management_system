package com.aurelis.travel.bootstrap;

import com.aurelis.travel.AurelisBackendApplication;
import com.aurelis.travel.security.SecurityConfiguration;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.AuditEventRepository;
import com.aurelis.travel.repository.RoleRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.auth.AuthenticationService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import com.aurelis.travel.service.bootstrap.InitialAdminBootstrapService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class BootstrapContextConfigurationTest {
    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(BootstrapSecurityConfiguration.class, InitialAdminBootstrapRunner.class,
                    InitialAdminBootstrapService.class, AuditService.class, ServiceSecurityContext.class)
            .withBean("users", AppUserRepository.class, () -> mock(AppUserRepository.class))
            .withBean("roles", RoleRepository.class, () -> mock(RoleRepository.class))
            .withBean("userRoles", UserRoleRepository.class, () -> mock(UserRoleRepository.class))
            .withBean("auditEvents", AuditEventRepository.class, () -> mock(AuditEventRepository.class))
            .withPropertyValues("spring.profiles.active=initial-admin-bootstrap",
                    "AURELIS_ADMIN_BOOTSTRAP_ENABLED=false");

    @Test
    void actualApplicationContextStartsWithIsolatedH2AndBootstrapProfile() {
        new ApplicationContextRunner()
                .withUserConfiguration(AurelisBackendApplication.class)
                .withInitializer(new ConfigDataApplicationContextInitializer())
                .withPropertyValues(
                        "spring.profiles.active=initial-admin-bootstrap",
                        "spring.main.web-application-type=none",
                        "spring.datasource.url=jdbc:h2:mem:aurelis_bootstrap_context;DB_CLOSE_DELAY=-1",
                        "spring.datasource.username=sa",
                        "spring.datasource.password=",
                        "spring.jpa.hibernate.ddl-auto=create-drop",
                        "spring.jpa.show-sql=false",
                        "spring.flyway.enabled=false",
                        "aurelis.jwt.secret=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
                        "AURELIS_ADMIN_BOOTSTRAP_ENABLED=false",
                        "AURELIS_ADMIN_BOOTSTRAP_SECRET=01234567890123456789012345678901")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context).hasSingleBean(InitialAdminBootstrapRunner.class);
                    assertThat(context).hasSingleBean(InitialAdminBootstrapService.class);
                    assertThat(context).hasSingleBean(AuditService.class);
                    assertThat(context).hasSingleBean(PasswordEncoder.class);
                    assertThat(context).hasSingleBean(AppUserRepository.class);
                    assertThat(context).hasSingleBean(RoleRepository.class);
                    assertThat(context).hasSingleBean(UserRoleRepository.class);
                    assertThat(context).hasSingleBean(AuditEventRepository.class);
                    assertThat(context).doesNotHaveBean(AuthenticationManager.class);
                    assertThat(context).doesNotHaveBean(AuthenticationConfiguration.class);
                    assertThat(context).doesNotHaveBean(SecurityConfiguration.class);
                    assertThat(context).doesNotHaveBean(AuthenticationService.class);
                    assertThat(context).doesNotHaveBean(com.aurelis.travel.controller.auth.AuthController.class);
                    assertThat(context.getEnvironment().getProperty("spring.datasource.url"))
                            .startsWith("jdbc:h2:mem:aurelis_bootstrap_context");
                    assertThat(context.getEnvironment().getProperty("spring.flyway.enabled"))
                            .isEqualTo("false");
                    assertThat(context.getEnvironment().getProperty("spring.main.web-application-type"))
                            .isEqualTo("none");
                });
    }

    @Test
    void bootstrapProfileLoadsPasswordHashingAndRunnerWithoutHttpAuthentication() {
        contextRunner.run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context).hasSingleBean(InitialAdminBootstrapRunner.class);
            assertThat(context).hasSingleBean(InitialAdminBootstrapService.class);
            assertThat(context).hasSingleBean(AuditService.class);
            assertThat(context).hasSingleBean(PasswordEncoder.class);
            assertThat(context).doesNotHaveBean(AuthenticationManager.class);
            assertThat(context).doesNotHaveBean(AuthenticationConfiguration.class);
            assertThat(context).doesNotHaveBean(SecurityConfiguration.class);
            assertThat(context).doesNotHaveBean(AuthenticationService.class);
            assertThat(context).doesNotHaveBean(com.aurelis.travel.controller.auth.AuthController.class);
        });
    }

    @Test
    void normalProfileRetainsRegularSecurityConfiguration() {
        assertThat(SecurityConfiguration.class.getAnnotation(Profile.class).value())
                .containsExactly("!initial-admin-bootstrap");
        assertThat(SecurityConfiguration.class.getDeclaredMethods())
                .extracting(java.lang.reflect.Method::getName)
                .contains("authenticationManager", "securityFilterChain", "passwordEncoder");
    }

    @Test
    void bootstrapProfilePropertiesKeepTheCliNonWeb() throws IOException {
        Properties properties = new Properties();
        try (var input = new ClassPathResource("application-initial-admin-bootstrap.properties").getInputStream()) {
            properties.load(input);
        }
        assertThat(properties.getProperty("spring.main.web-application-type")).isEqualTo("none");
    }

}
