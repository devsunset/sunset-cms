package com.sunset.cms.infra.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

/**
 * Migration-only mode for deployment Jobs (Helm pre-install/pre-upgrade hook,
 * Quadlet one-shot unit). Enabled with {@code cms.migration.only=true}:
 * Flyway auto-configuration applies migrations during context startup, then
 * this runner exits the process with code 0 so the Job can complete before
 * application Pods start. Never enable on long-running services.
 */
@Configuration
@ConditionalOnProperty(name = "cms.migration.only", havingValue = "true")
public class MigrationOnlyRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MigrationOnlyRunner.class);

    private final ApplicationContext context;

    public MigrationOnlyRunner(ApplicationContext context) {
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        log.info("Migration-only mode: Flyway migration finished, exiting.");
        int code = SpringApplication.exit(context, () -> 0);
        System.exit(code);
    }
}
