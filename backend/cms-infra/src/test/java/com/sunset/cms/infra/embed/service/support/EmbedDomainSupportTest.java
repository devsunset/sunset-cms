package com.sunset.cms.infra.embed.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sunset.cms.common.exception.BusinessException;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 임베드 허용 도메인 정규화와 Origin 검사 검증. */
class EmbedDomainSupportTest {

    private final EmbedDomainSupport support = new EmbedDomainSupport();

    @Test
    void normalizeStripsSchemePathAndPort() {
        assertThat(support.normalizeDomains(List.of(
                        "https://www.Partner.co.kr:8443/embed", "*.partner.co.kr")))
                .isEqualTo("www.partner.co.kr,*.partner.co.kr");
    }

    @Test
    void normalizeRejectsInvalidAndEmpty() {
        assertThatThrownBy(() -> support.normalizeDomains(List.of("not a domain")))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> support.normalizeDomains(List.of()))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("허용 도메인");
    }

    @Test
    void exactAndWildcardMatching() {
        String allowed = "www.partner.co.kr,*.news.co.kr";
        assertThat(support.isAllowed(allowed, "https://www.partner.co.kr", null)).isTrue();
        assertThat(support.isAllowed(allowed, "https://m.news.co.kr", null)).isTrue();
        assertThat(support.isAllowed(allowed, "https://news.co.kr", null)).isFalse();
        assertThat(support.isAllowed(allowed, "https://evil-partner.co.kr", null)).isFalse();
        assertThat(support.isAllowed(allowed, null, "https://www.partner.co.kr/page")).isTrue();
    }

    @Test
    void missingOriginOnlyAllowedForWildcardAll() {
        assertThat(support.isAllowed("www.partner.co.kr", null, null)).isFalse();
        assertThat(support.isAllowed("*", null, null)).isTrue();
        assertThat(support.allowedOrigin("www.partner.co.kr", "https://other.co.kr", null)).isNull();
        assertThat(support.allowedOrigin(
                        "www.partner.co.kr", "https://www.partner.co.kr", null))
                .isEqualTo("https://www.partner.co.kr");
    }
}
