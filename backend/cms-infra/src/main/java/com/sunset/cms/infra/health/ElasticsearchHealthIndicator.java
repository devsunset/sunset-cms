package com.sunset.cms.infra.health;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch.cluster.HealthResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

/**
 * Spring Boot Actuator {@code /actuator/health} 응답에 Elasticsearch 클러스터 상태를 붙입니다.
 * <p>헬스 체크가 실패하면(연결 불가 등) 애플리케이션 전체가 DOWN으로 보일 수 있으니,
 * 운영에서 ES가 선택 의존성이면 커스텀 헬스 정책을 검토하세요.</p>
 */
@Component
@RequiredArgsConstructor
public class ElasticsearchHealthIndicator implements HealthIndicator {

    private final ElasticsearchClient elasticsearchClient;

    @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}")
    private String searchEngine;

    @Override
    public Health health() {
        if ("postgres".equalsIgnoreCase(searchEngine)
                || "postgresql".equalsIgnoreCase(searchEngine)) {
            return Health.up()
                    .withDetail("engine", "postgres")
                    .withDetail("status", "disabled")
                    .build();
        }
        try {
            HealthResponse response = elasticsearchClient.cluster().health();
            String status = response.status().jsonValue();
            return Health.up()
                    .withDetail("clusterName", response.clusterName())
                    .withDetail("status", status)
                    .withDetail("numberOfNodes", response.numberOfNodes())
                    .build();
        } catch (IOException e) {
            return Health.down().withException(e).build();
        }
    }
}
