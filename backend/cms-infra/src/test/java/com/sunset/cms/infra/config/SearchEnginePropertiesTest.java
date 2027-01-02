package com.sunset.cms.infra.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** 검색 엔진 설치 옵션 정규화를 검증한다. */
class SearchEnginePropertiesTest {

    @Test
    void defaultsToElasticsearch() {
        assertThat(SearchEngineProperties.normalize(null)).isEqualTo("elasticsearch");
        assertThat(SearchEngineProperties.normalize("")).isEqualTo("elasticsearch");
        assertThat(SearchEngineProperties.normalize("unknown")).isEqualTo("elasticsearch");
    }

    @Test
    void acceptsPostgresAliases() {
        assertThat(SearchEngineProperties.normalize("postgres")).isEqualTo("postgres");
        assertThat(SearchEngineProperties.normalize(" PostgreSQL ")).isEqualTo("postgres");
    }
}
