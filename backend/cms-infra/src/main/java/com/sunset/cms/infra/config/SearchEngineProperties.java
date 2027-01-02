package com.sunset.cms.infra.config;

import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 검색 엔진 선택 설정.
 *
 * 기본값은 Elasticsearch이며, 설치 설정에서 PostgreSQL 검색을 고르면
 * {@code cms.search.engine=postgres}(환경변수 {@code CMS_SEARCH_ENGINE})로
 * 색인·재색인을 건너뛰고 DB 직접 검색으로 동작한다. Elasticsearch
 * 컨테이너를 띄우지 않는 소규모 설치를 위한 선택이다.
 */
@Component
public class SearchEngineProperties {

    public static final String ELASTICSEARCH = "elasticsearch";
    public static final String POSTGRES = "postgres";

    private final String engine;

    public SearchEngineProperties(
            @Value("${cms.search.engine:${CMS_SEARCH_ENGINE:elasticsearch}}") String engine) {
        this.engine = normalize(engine);
    }

    public String engine() {
        return engine;
    }

    public boolean isElasticsearch() {
        return ELASTICSEARCH.equals(engine);
    }

    public boolean isPostgres() {
        return POSTGRES.equals(engine);
    }

    /** 알 수 없는 값은 기본값(Elasticsearch)으로 처리한다. */
    static String normalize(String raw) {
        if (raw == null) {
            return ELASTICSEARCH;
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        return POSTGRES.equals(value) || "postgresql".equals(value) ? POSTGRES : ELASTICSEARCH;
    }
}
