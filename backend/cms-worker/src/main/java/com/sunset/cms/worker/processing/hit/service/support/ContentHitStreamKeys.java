package com.sunset.cms.worker.processing.hit.service.support;

/**
 * ContentHitStreamKeys 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public final class ContentHitStreamKeys {

    public static final String STREAM_KEY = "cms:stats:content-view";
    public static final String CONSUMER_GROUP = "worker-db-flush";

    private ContentHitStreamKeys() {}
}
