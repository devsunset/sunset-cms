package com.sunset.cms.infra.config;

import org.flywaydb.core.Flyway;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Flyway validate 전용 모드. {@code cms.flyway.mode=validate}인 앱(cms-api-publish)은
 * 마이그레이션을 실행하지 않고, 적용된 스키마가 마이그레이션 파일과 일치하는지만 검증한다.
 *
 * <p>마이그레이션 실행 주체는 cms-api-author 하나로 고정한다. 공개 조회 앱인 publish에
 * DDL 실행 권한·책임을 주지 않으면서, 스키마가 뒤처진 상태로 조용히 뜨는 것은 막기 위함이다.
 * 스키마가 아직 적용되지 않은 DB에서는 validate가 실패해 기동이 중단되므로,
 * 배포 순서는 author(마이그레이션) → publish/worker 순서를 지킨다.
 * 절차와 근거는 docs/operations/database-migration.md 참조.</p>
 */
@Configuration
@ConditionalOnProperty(name = "cms.flyway.mode", havingValue = "validate")
public class FlywayValidateOnlyConfiguration {

    /**
     * 기본 migrate 전략을 validate만 수행하는 전략으로 교체한다.
     *
     * @return validate 전용 마이그레이션 전략
     */
    @Bean
    public FlywayMigrationStrategy flywayValidateOnlyStrategy() {
        return Flyway::validate;
    }
}
