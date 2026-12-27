package com.sunset.cms.infra.storage;

import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.type.AnnotatedTypeMetadata;

/**
 * StorageTypeServerCondition 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public final class StorageTypeServerCondition implements Condition {

    @Override
    public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
        String type = context.getEnvironment().getProperty("storage.type");
        if (type != null && !type.isBlank()) {
            return "server".equalsIgnoreCase(type.trim());
        }
        String backend = context.getEnvironment().getProperty("storage.backend");
        if (backend == null || backend.isBlank()) {
            return true;
        }
        return "local".equalsIgnoreCase(backend.trim());
    }
}
