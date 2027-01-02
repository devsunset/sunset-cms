package com.sunset.cms.author.site.quality.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.quality.dto.response.PublishedContentInternalResponse;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckRunInternalResponse;
import com.sunset.cms.author.site.quality.dto.response.QualityCheckRunResponse;
import com.sunset.cms.author.site.quality.mapper.QualityCheckMapper;
import com.sunset.cms.author.site.quality.service.support.ExternalLinkChecker;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/** 링크 검사·접근성 점검 실행 흐름(판정·저장·동시 실행 차단)을 고정한다. */
class QualityCheckServiceTest {

    private QualityCheckMapper mapper;
    private ExternalLinkChecker externalChecker;
    private QualityCheckService service;
    private Authentication authentication;

    @BeforeEach
    void setUp() {
        mapper = mock(QualityCheckMapper.class);
        externalChecker = mock(ExternalLinkChecker.class);
        service = new QualityCheckService(mapper, new com.sunset.cms.author.site.quality.service.support.ExternalUrlBatchChecker(externalChecker, 4, 2, 30), 500);
        authentication = new UsernamePasswordAuthenticationToken(
                new UserPrincipal("editor1", "편집자", "EDITOR", "EDITOR", false), null, List.of());
        when(mapper.countRunningRuns(anyString())).thenReturn(0);
        when(mapper.insertRun(anyString(), anyBoolean(), anyString(), any())).thenAnswer(invocation -> {
            Map<String, Object> idHolder = invocation.getArgument(3);
            idHolder.put("id", 7L);
            return 1;
        });
        when(mapper.selectLatestCompletedRun(anyString())).thenAnswer(invocation ->
                new QualityCheckRunInternalResponse(7L, invocation.getArgument(0), "COMPLETED",
                        1, 0, 0, 0, 0, 0, true, OffsetDateTime.now(), OffsetDateTime.now(), "editor1"));
        when(mapper.selectIssuesByRunId(anyLong())).thenReturn(List.of());
        when(mapper.selectSiteNodePaths()).thenReturn(List.of("", "menu1", "menu3", "menu3/guide"));
        when(mapper.selectExistingAssetIds(anyList())).thenReturn(List.of());
        when(mapper.selectAssetFileKeysByUuids(anyList())).thenReturn(List.of());
    }

    private void givenContent(String metadataJson) {
        when(mapper.selectPublishedContents()).thenReturn(List.of(
                new PublishedContentInternalResponse(11L, "안내", "guide", "menu3", metadataJson)));
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> capturedIssues() {
        ArgumentCaptor<List<Map<String, Object>>> captor = ArgumentCaptor.forClass(List.class);
        verify(mapper).insertIssues(eq(7L), captor.capture());
        return captor.getValue();
    }

    @Test
    void linkCheckFindsBrokenInternalExternalAndAsset() {
        givenContent("""
                {"blocks":[
                  {"id":"b1","type":"RICH_TEXT","data":{"html":
                    "<p><a href=\\"/menu3/guide\\">정상</a> <a href=\\"/menu3/guid\\">오타</a> <a href=\\"https://example.com/gone\\">외부</a></p>"}},
                  {"id":"b2","type":"IMAGE","data":{"webAssetId":99,"webAlt":"설명"}},
                  {"id":"b3","type":"CTA","data":{"label":"이동","href":"relative/path"}}
                ]}
                """);
        when(externalChecker.check("https://example.com/gone")).thenReturn(
                new ExternalLinkChecker.Result(ExternalLinkChecker.BROKEN, 404, "페이지가 없습니다(404)."));

        QualityCheckRunResponse result = service.runLinkCheck(true, authentication);

        assertThat(result).isNotNull();
        List<Map<String, Object>> issues = capturedIssues();
        assertThat(issues).extracting(row -> row.get("ruleCode"))
                .containsExactlyInAnyOrder("LINK_BROKEN_INTERNAL", "LINK_BROKEN_EXTERNAL",
                        "LINK_ASSET_MISSING", "LINK_RELATIVE_PATH");
        Map<String, Object> internal = issues.stream()
                .filter(row -> "LINK_BROKEN_INTERNAL".equals(row.get("ruleCode"))).findFirst().orElseThrow();
        assertThat((String) internal.get("guidance")).contains("/menu3/guide");
        assertThat(internal.get("publicPath")).isEqualTo("/menu3/guide");
        verify(mapper).completeRun(eq(7L), eq(1), eq(5), eq(4), eq(4), eq(0), eq(0));
    }

    @Test
    void linkCheckWithoutExternalSkipsExternalUrls() {
        givenContent("""
                {"blocks":[{"id":"b1","type":"CTA","data":{"label":"외부","href":"https://example.com/a"}}]}
                """);

        service.runLinkCheck(false, authentication);

        verify(externalChecker, never()).check(anyString());
        verify(mapper, never()).insertIssues(anyLong(), anyList());
        verify(mapper).completeRun(eq(7L), eq(1), eq(0), eq(0), eq(0), eq(0), eq(1));
    }

    @Test
    void sameExternalUrlIsCheckedOnce() {
        givenContent("""
                {"blocks":[
                  {"id":"b1","type":"CTA","data":{"label":"하나","href":"https://example.com/gone"}},
                  {"id":"b2","type":"CTA","data":{"label":"둘","href":"https://example.com/gone"}}
                ]}
                """);
        when(externalChecker.check("https://example.com/gone")).thenReturn(
                new ExternalLinkChecker.Result(ExternalLinkChecker.BROKEN, 404, "페이지가 없습니다(404)."));

        service.runLinkCheck(true, authentication);

        verify(externalChecker).check("https://example.com/gone");
        assertThat(capturedIssues()).hasSize(2);
    }

    @Test
    void accessibilityRunStoresIssuesAndCounts() {
        givenContent("""
                {"blocks":[
                  {"id":"b1","type":"HEADING","data":{"text":"제목","level":2}},
                  {"id":"b2","type":"IMAGE","data":{"webAssetId":1,"webAlt":""}}
                ]}
                """);
        when(mapper.selectExistingAssetIds(anyList())).thenReturn(List.of(1L));

        service.runAccessibilityCheck(authentication);

        assertThat(capturedIssues()).extracting(row -> row.get("ruleCode"))
                .containsExactly("A11Y_IMAGE_ALT_MISSING");
        verify(mapper).completeRun(eq(7L), eq(1), eq(2), eq(1), eq(1), eq(0), eq(0));
    }

    @Test
    void concurrentRunIsRejected() {
        when(mapper.countRunningRuns(QualityCheckService.LINK)).thenReturn(1);

        assertThatThrownBy(() -> service.runLinkCheck(true, authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("이미 실행 중");
        verify(mapper, never()).insertRun(anyString(), anyBoolean(), anyString(), any());
    }

    @Test
    void latestIsNullBeforeFirstRun() {
        when(mapper.selectLatestCompletedRun(QualityCheckService.LINK)).thenReturn(null);
        assertThat(service.latest(QualityCheckService.LINK)).isNull();
    }

    @Test
    void internalPathNormalization() {
        assertThat(QualityCheckService.normalizeInternalPath("/menu3/guide.html?x=1#top"))
                .isEqualTo("menu3/guide");
        assertThat(QualityCheckService.normalizeInternalPath("/")).isEmpty();
        assertThat(QualityCheckService.publicPath(
                new PublishedContentInternalResponse(1L, "t", "slug", "", "{}"))).isEqualTo("/slug");
        assertThat(QualityCheckService.publicPath(
                new PublishedContentInternalResponse(1L, "t", null, "menu1", "{}"))).isNull();
    }
}
