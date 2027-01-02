package com.sunset.cms.publish.embed.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.apitoken.service.ApiTokenVerifyService;
import com.sunset.cms.infra.embed.service.support.EmbedDomainSupport;
import com.sunset.cms.publish.content.service.PublishService;
import com.sunset.cms.publish.embed.dto.response.EmbedContentResponse;
import com.sunset.cms.publish.embed.dto.response.EmbedDefinitionInternalResponse;
import com.sunset.cms.publish.embed.dto.response.HeadlessContentResponse;
import com.sunset.cms.publish.embed.mapper.EmbedPublishMapper;
import com.sunset.cms.publish.embed.service.support.EmbedContentSupport;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 임베드 도메인 제한, 스크립트 생성, 헤드리스 토큰 제공 검증. */
class EmbedPublishServiceTest {

    private EmbedPublishMapper mapper;
    private PublishService publishService;
    private ApiTokenVerifyService tokenVerifyService;
    private EmbedPublishService service;

    @BeforeEach
    void setUp() {
        mapper = mock(EmbedPublishMapper.class);
        publishService = mock(PublishService.class);
        tokenVerifyService = mock(ApiTokenVerifyService.class);
        service = new EmbedPublishService(
                mapper, publishService, new EmbedDomainSupport(),
                new EmbedContentSupport(), tokenVerifyService);
        when(mapper.selectEmbedByKey("emb_key")).thenReturn(new EmbedDefinitionInternalResponse(
                5L, "파트너 임베드", "hello-world", "emb_key",
                "www.partner.co.kr", "AUTO", 720, true, true));
        when(publishService.findPublishedBySlug("hello-world")).thenReturn(content());
    }

    private ContentResponse content() {
        Map<String, Object> metadata = Map.of(
                "summary", "요약 <b>텍스트</b>",
                "blocks", List.of(
                        Map.of("type", "paragraph", "text", "첫 문단입니다."),
                        Map.of("type", "html", "html", "<p>둘째 <script>alert(1)</script>문단</p>")));
        return new ContentResponse(
                1L, "안녕 세상", "hello-world", metadata, "PUBLISHED", "PUBLISHED", null,
                "admin", null, null, 1, LocalDateTime.now(), LocalDateTime.now(),
                LocalDateTime.now(), "news", null, null, null, null, null, null);
    }

    @Test
    void allowedDomainGetsContentAndRecordsView() {
        EmbedContentResponse body =
                service.embedContent("emb_key", "https://www.partner.co.kr", null);

        assertThat(body.title()).isEqualTo("안녕 세상");
        assertThat(body.summary()).isEqualTo("요약 텍스트");
        assertThat(body.paragraphs()).containsExactly("첫 문단입니다.", "둘째 문단");
        assertThat(body.canonicalPath()).isEqualTo("/news/hello-world");
        verify(mapper).updateEmbedView(any());
    }

    @Test
    void disallowedDomainIsRejected() {
        assertThatThrownBy(() -> service.embedContent(
                        "emb_key", "https://evil.co.kr", null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("허용 도메인");
        assertThat(service.allowedOrigin("emb_key", "https://evil.co.kr", null)).isNull();
        assertThat(service.allowedOrigin("emb_key", "https://www.partner.co.kr", null))
                .isEqualTo("https://www.partner.co.kr");
    }

    @Test
    void scriptRendersTextOnly() {
        String script = service.embedScript("emb_key", "https://api.cms.co.kr");

        assertThat(script).contains("https://api.cms.co.kr/api/embed/v1/emb_key");
        assertThat(script).contains("textContent");
        assertThat(script).doesNotContain("insertAdjacentHTML");
    }

    @Test
    void headlessRequiresTokenScope() {
        HeadlessContentResponse body =
                service.headlessContent("sunset_token", "203.0.113.1", "hello-world");

        verify(tokenVerifyService).verify(eq("sunset_token"), eq("HEADLESS_READ"), eq("203.0.113.1"));
        assertThat(body.paragraphs()).hasSize(2);
        assertThat(body.blocks()).hasSize(2);
    }
}
