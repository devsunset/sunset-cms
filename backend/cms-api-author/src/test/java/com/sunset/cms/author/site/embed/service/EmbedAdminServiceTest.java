package com.sunset.cms.author.site.embed.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.embed.dto.request.EmbedUpsertRequest;
import com.sunset.cms.author.site.embed.dto.response.EmbedInternalResponse;
import com.sunset.cms.author.site.embed.dto.response.EmbedResponse;
import com.sunset.cms.author.site.embed.mapper.EmbedMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.embed.service.support.EmbedDomainSupport;
import com.sunset.cms.infra.security.UserPrincipal;
import java.lang.reflect.Field;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 임베드 등록 검증(발행 콘텐츠·허용 도메인)과 코드 조각 생성 검증. */
class EmbedAdminServiceTest {

    private EmbedMapper mapper;
    private EmbedAdminService service;
    private final UserPrincipal editor =
            new UserPrincipal("editor", "편집자", "편집자", "EDITOR", false);

    @BeforeEach
    void setUp() throws Exception {
        mapper = mock(EmbedMapper.class);
        service = new EmbedAdminService(mapper, new EmbedDomainSupport());
        Field field = EmbedAdminService.class.getDeclaredField("publicBaseUrl");
        field.setAccessible(true);
        field.set(service, "https://api.partner-cms.co.kr");
    }

    private EmbedUpsertRequest request(String slug, List<String> domains) {
        return new EmbedUpsertRequest(
                "파트너 임베드", slug, domains, "AUTO", 720, true, true);
    }

    @Test
    void createBuildsSnippetAndUrls() {
        when(mapper.countPublishedContentBySlug("hello-world")).thenReturn(1L);
        when(mapper.insertEmbed(any())).thenReturn(5L);
        when(mapper.selectEmbedById(5L)).thenReturn(new EmbedInternalResponse(
                5L, "파트너 임베드", "hello-world", "emb_testkey123",
                "www.partner.co.kr", "AUTO", 720, true, true, 0L, null,
                "안녕 세상", true, LocalDateTime.now(), LocalDateTime.now()));

        EmbedResponse created = service.createEmbed(
                request("hello-world", List.of("https://www.partner.co.kr/page")), editor);

        assertThat(created.snippet())
                .contains("data-sunset-embed=\"emb_testkey123\"")
                .contains("https://api.partner-cms.co.kr/api/embed/v1/emb_testkey123.js");
        assertThat(created.jsonUrl())
                .isEqualTo("https://api.partner-cms.co.kr/api/embed/v1/emb_testkey123");
        assertThat(created.allowedDomains()).containsExactly("www.partner.co.kr");
        assertThat(created.contentPublished()).isTrue();
    }

    @Test
    void unpublishedContentIsRejected() {
        when(mapper.countPublishedContentBySlug("draft-post")).thenReturn(0L);

        assertThatThrownBy(() -> service.createEmbed(
                        request("draft-post", List.of("www.partner.co.kr")), editor))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("발행된 콘텐츠를 찾을 수 없습니다");
    }

    @Test
    void invalidDomainIsRejected() {
        when(mapper.countPublishedContentBySlug("hello-world")).thenReturn(1L);

        assertThatThrownBy(() -> service.createEmbed(
                        request("hello-world", List.of("not a domain")), editor))
                .hasMessageContaining("허용 도메인 형식");
    }
}
