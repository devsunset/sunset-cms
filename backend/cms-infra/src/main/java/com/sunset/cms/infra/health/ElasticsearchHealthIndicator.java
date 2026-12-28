package com.sunset.cms.infra.health;

import co.elastic.clients.elasticsearch.ElasticsearchClient;
import co.elastic.clients.elasticsearch.cluster.HealthResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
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
/**
 * ElasticsearchHealthIndicator 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public class ElasticsearchHealthIndicator implements HealthIndicator {

    private final ElasticsearchClient elasticsearchClient;

    @Override
    public Health health() {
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
