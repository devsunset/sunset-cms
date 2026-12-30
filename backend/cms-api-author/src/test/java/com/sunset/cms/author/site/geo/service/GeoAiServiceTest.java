package com.sunset.cms.author.site.geo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.geo.GeoTestFixtures;
import com.sunset.cms.author.site.geo.ai.GeoAiProvider;
import com.sunset.cms.author.site.geo.dto.request.AiGenerateRequest;
import com.sunset.cms.author.site.geo.dto.response.AiGenerationInternalResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoContentInternalResponse;
import com.sunset.cms.author.site.geo.exception.GeoApiException;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import java.time.OffsetDateTime;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * AI 글쓰기 안전 규칙 테스트: 미설정 거부, 토큰 한도, 승인 전 미반영,
 * 승인 반영 위치(작업본 우선·발행 중 차단), FAQ 해석.
 */
class GeoAiServiceTest {

    private final GeoMapper geoMapper = mock(GeoMapper.class);
    private final GeoAiProvider provider = mock(GeoAiProvider.class);
    private final GeoAiService service = new GeoAiService(geoMapper, provider, new com.sunset.cms.infra.approval.SelfApprovalGuard(new com.sunset.cms.infra.approval.ApprovalPolicyProperties()));

    @Test
    void generateRejectedWhenNotConfigured() {
        when(provider.isConfigured()).thenReturn(false);
        assertThatThrownBy(() -> service.generate(
                new AiGenerateRequest(null, "SUMMARY", "요약해줘", "원문"), "author1"))
                .isInstanceOf(GeoApiException.class)
                .extracting(e -> ((GeoApiException) e).getCode())
                .isEqualTo("GEO-AI-001");
        verify(provider, never()).generate(anyString(), any(), any());
    }

    @Test
    void generateRejectedWhenMonthlyTokenLimitExceeded() {
        when(provider.isConfigured()).thenReturn(true);
        when(provider.monthlyTokenLimit()).thenReturn(1000L);
        when(geoMapper.sumAiTokensThisMonth()).thenReturn(1000L);
        assertThatThrownBy(() -> service.generate(
                new AiGenerateRequest(null, "SUMMARY", "요약해줘", "원문"), "author1"))
                .isInstanceOf(GeoApiException.class)
                .extracting(e -> ((GeoApiException) e).getCode())
                .isEqualTo("GEO-AI-002");
        verify(provider, never()).generate(anyString(), any(), any());
    }

    @Test
    void generateStoresPendingApprovalWithoutApplying() {
        when(provider.isConfigured()).thenReturn(true);
        when(provider.monthlyTokenLimit()).thenReturn(100000L);
        when(provider.providerName()).thenReturn("openai-compatible");
        when(provider.modelName()).thenReturn("test-model");
        when(geoMapper.sumAiTokensThisMonth()).thenReturn(0L);
        when(provider.generate(eq("SUMMARY"), any(), any()))
                .thenReturn(new GeoAiProvider.GenerationResult("생성된 요약", 123));
        doAnswer(inv -> {
            Map<String, Object> holder = inv.getArgument(11);
            holder.put("id", 77L);
            return null;
        }).when(geoMapper).insertAiGeneration(
                any(), anyString(), anyString(), any(), any(), any(), any(), any(),
                anyInt(), any(), any(), any());

        var response = service.generate(
                new AiGenerateRequest(null, "SUMMARY", "요약해줘", "원문"), "author1");
        assertThat(response.generationId()).isEqualTo(77L);
        assertThat(response.status()).isEqualTo("PENDING_APPROVAL");
        assertThat(response.tokensUsed()).isEqualTo(123);
        verify(geoMapper, never()).updateMasterMetadata(anyLong(), any(), any());
        verify(geoMapper, never()).updateRevisionMetadata(anyLong(), any(), any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void approveAppliesSummaryToEditableRevision() {
        AiGenerationInternalResponse generation = generation("SUMMARY", "새 AI 요약", "PENDING_APPROVAL");
        when(geoMapper.selectAiGeneration(5L)).thenReturn(generation,
                generation("SUMMARY", "새 AI 요약", "APPROVED"));
        GeoContentInternalResponse base = GeoTestFixtures.row(GeoTestFixtures.fullMetadata());
        GeoContentInternalResponse withRevision = new GeoContentInternalResponse(
                base.contentId(), base.title(), base.slug(), base.serviceStatus(),
                base.publishedAt(), base.masterUpdatedAt(), base.authorId(), base.authorName(),
                base.contentTypeCode(), base.contentTypeName(), base.masterMetadata(),
                9L, base.title(), base.slug(), "DRAFT", GeoTestFixtures.fullMetadata(),
                base.masterUpdatedAt());
        when(geoMapper.selectContentSnapshot(1L)).thenReturn(withRevision);
        when(geoMapper.updateAiGenerationDecision(eq(5L), eq("APPROVED"), any(), any(), any()))
                .thenReturn(1);

        var response = service.approve(5L, "editor1");
        assertThat(response.status()).isEqualTo("APPROVED");

        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(geoMapper).updateRevisionMetadata(eq(9L), captor.capture(), eq("editor1"));
        Map<String, Object> page = (Map<String, Object>) captor.getValue().get("page");
        Map<String, Object> geo = (Map<String, Object>) page.get("geo");
        assertThat(geo.get("aiSummary")).isEqualTo("새 AI 요약");
        verify(geoMapper, never()).updateMasterMetadata(anyLong(), any(), any());
    }

    @Test
    void approveBlockedForPublishedContentWithoutEditableRevision() {
        when(geoMapper.selectAiGeneration(5L))
                .thenReturn(generation("SUMMARY", "요약", "PENDING_APPROVAL"));
        when(geoMapper.selectContentSnapshot(1L))
                .thenReturn(GeoTestFixtures.row(GeoTestFixtures.fullMetadata()));

        assertThatThrownBy(() -> service.approve(5L, "editor1"))
                .isInstanceOf(GeoApiException.class)
                .extracting(e -> ((GeoApiException) e).getCode())
                .isEqualTo("GEO-AI-004");
        verify(geoMapper, never()).updateMasterMetadata(anyLong(), any(), any());
        verify(geoMapper, never()).updateAiGenerationDecision(
                anyLong(), anyString(), any(), any(), any());
    }

    @Test
    void faqOutputParsingJsonAndLinesAndFailure() {
        var json = service.parseFaqOutput(
                "[{\"question\":\"Q1\",\"answer\":\"A1\"},{\"question\":\"Q2\",\"answer\":\"A2\"}]");
        assertThat(json).hasSize(2);
        var lines = service.parseFaqOutput("Q: 질문1\nA: 답변1\nQ: 질문2\nA: 답변2");
        assertThat(lines).hasSize(2);
        assertThatThrownBy(() -> service.parseFaqOutput("해석 불가 텍스트"))
                .isInstanceOf(GeoApiException.class)
                .extracting(e -> ((GeoApiException) e).getCode())
                .isEqualTo("GEO-AI-006");
    }

    private AiGenerationInternalResponse generation(String task, String output, String status) {
        return new AiGenerationInternalResponse(
                5L, 1L, task, status, "프롬프트", "원문", output,
                "openai-compatible", "test-model", 100, "author1",
                "APPROVED".equals(status) ? "editor1" : null,
                "APPROVED".equals(status) ? OffsetDateTime.now() : null,
                "APPROVED".equals(status) ? "REVISION" : null,
                "APPROVED".equals(status) ? "page.geo.aiSummary" : null,
                OffsetDateTime.now(), OffsetDateTime.now());
    }
}
