package com.sunset.cms.infra.audit;

import org.springframework.web.util.ContentCachingRequestWrapper;

/**
 * AuditRequestCachingHolder 클래스.
 *
 * 공통 인프라 연동을 캡슐화해 상위 계층이 도메인 로직에 집중하도록 돕는다.
 * 스토리지·캐시·검색·감사 같은 기술 구현 세부사항을 일관된 인터페이스로 제공한다.
 */
public final class AuditRequestCachingHolder {

    private static final ThreadLocal<ContentCachingRequestWrapper> CURRENT = new ThreadLocal<>();

    private AuditRequestCachingHolder() {}

    public static void set(ContentCachingRequestWrapper wrapper) {
        CURRENT.set(wrapper);
    }

    public static ContentCachingRequestWrapper get() {
        return CURRENT.get();
    }

    public static void remove() {
        CURRENT.remove();
    }
}
