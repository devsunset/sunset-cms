package com.sunset.cms.author.site.css.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpsertRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeResolvedInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionInternalResponse;
import com.sunset.cms.author.site.css.mapper.CssThemeMapper;
import com.sunset.cms.common.css.CssThemeValidator;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/** CSS 테마 서비스 규칙 테스트(검증·할당 대상·삭제 차단·미리보기). */
class CssThemeServiceTest {

    private final CssThemeMapper mapper = mock(CssThemeMapper.class);
    private final CssThemeService service = new CssThemeService(mapper);
    private final Authentication authentication = new UsernamePasswordAuthenticationToken(
            new UserPrincipal("editor", "편집자", "ROLE_EDITOR", "EDITOR", false), null, java.util.List.of());

    private static CssThemeInternalResponse theme(long assignmentCount) {
        String css = "body { color: red; }";
        return new CssThemeInternalResponse(1L, "테마", "설명", css, 1,
                CssThemeValidator.contentHash(css), assignmentCount, 20L,
                OffsetDateTime.now(), OffsetDateTime.now());
    }

    @Test
    void createRejectsDangerousCssWithLineMessage() {
        CssThemeUpsertRequest request = new CssThemeUpsertRequest(
                "테마", null, "body { color: red; }\n@import url(https://evil.invalid/x.css);");
        assertThatThrownBy(() -> service.create(request, authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("2번째 줄");
        verify(mapper, never()).insertTheme(any(), any());
    }

    @Test
    void createStoresHashAndReturnsCssUrl() {
        when(mapper.insertTheme(any(), eq("editor"))).thenReturn(1L);
        when(mapper.selectTheme(1L)).thenReturn(theme(0L));
        var created = service.create(
                new CssThemeUpsertRequest("테마", "설명", "body { color: red; }"), authentication);
        assertThat(created.cssUrl()).isEqualTo(
                "/api/publish/css-theme/" + CssThemeValidator.contentHash("body { color: red; }") + ".css");
    }

    @Test
    void deleteBlockedWhileAssigned() {
        when(mapper.selectTheme(1L)).thenReturn(theme(2L));
        assertThatThrownBy(() -> service.delete(1L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("2곳에 적용 중");
        verify(mapper, never()).deleteTheme(1L);
    }

    @Test
    void assignValidatesScopeTargetShapeAndExistence() {
        assertThatThrownBy(() -> service.assign(
                new CssThemeAssignmentRequest("SITE", 3L, 1L), authentication))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.assign(
                new CssThemeAssignmentRequest("MENU", null, 1L), authentication))
                .isInstanceOf(BusinessException.class);
        when(mapper.countSiteNode(9L)).thenReturn(0L);
        assertThatThrownBy(() -> service.assign(
                new CssThemeAssignmentRequest("MENU", 9L, 1L), authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("공개 메뉴를 찾을 수 없습니다");
    }

    @Test
    void assignUpsertsAndReturnsAssignment() {
        when(mapper.countContent(7L)).thenReturn(1L);
        when(mapper.selectTheme(1L)).thenReturn(theme(1L));
        when(mapper.selectAssignment("CONTENT", 7L)).thenReturn(new CssThemeAssignmentInternalResponse(
                5L, "CONTENT", 7L, "게시물 제목", 1L, "테마",
                OffsetDateTime.now(), OffsetDateTime.now()));
        var assigned = service.assign(new CssThemeAssignmentRequest("content", 7L, 1L), authentication);
        assertThat(assigned.scope()).isEqualTo("CONTENT");
        assertThat(assigned.targetLabel()).isEqualTo("게시물 제목");
        verify(mapper).upsertAssignment(
                eq(new CssThemeAssignmentRequest("CONTENT", 7L, 1L)), eq("editor"));
    }

    @Test
    void unassignMissingAssignmentIsNotFound() {
        when(mapper.deleteAssignment("HOME", null)).thenReturn(0);
        assertThatThrownBy(() -> service.unassign("HOME", null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("해제할 CSS 테마 할당이 없습니다");
    }

    @Test
    void updateRecordsNewVersionWhenBodyChanges() {
        String nextCss = "body { color: blue; }";
        CssThemeInternalResponse after = new CssThemeInternalResponse(1L, "테마", "설명", nextCss, 2,
                CssThemeValidator.contentHash(nextCss), 0L, 21L,
                OffsetDateTime.now(), OffsetDateTime.now());
        when(mapper.selectTheme(1L)).thenReturn(theme(0L), after);
        when(mapper.updateTheme(eq(1L), any(), eq("editor"))).thenReturn(1);
        var updated = service.update(1L,
                new CssThemeUpsertRequest("테마", "설명", nextCss), authentication);
        assertThat(updated.version()).isEqualTo(2);
        verify(mapper).insertVersion(eq(1L), eq(2), eq(nextCss), any(), eq("테마 수정"), eq("editor"));
    }

    @Test
    void rollbackRestoresOldBodyAsNewVersion() {
        String oldCss = "body { color: green; }";
        CssThemeInternalResponse current = new CssThemeInternalResponse(1L, "테마", "설명",
                "body { color: blue; }", 2,
                CssThemeValidator.contentHash("body { color: blue; }"), 0L, 21L,
                OffsetDateTime.now(), OffsetDateTime.now());
        CssThemeInternalResponse after = new CssThemeInternalResponse(1L, "테마", "설명", oldCss, 3,
                CssThemeValidator.contentHash(oldCss), 0L, 22L,
                OffsetDateTime.now(), OffsetDateTime.now());
        when(mapper.selectTheme(1L)).thenReturn(current, after);
        when(mapper.selectVersion(1L, 1)).thenReturn(new CssThemeVersionInternalResponse(
                11L, 1L, 1, oldCss, CssThemeValidator.contentHash(oldCss), "테마 생성", "editor",
                OffsetDateTime.now()));
        when(mapper.updateTheme(eq(1L), any(), eq("editor"))).thenReturn(1);
        var rolledBack = service.rollback(1L, 1, authentication);
        assertThat(rolledBack.version()).isEqualTo(3);
        assertThat(rolledBack.cssBody()).isEqualTo(oldCss);
        verify(mapper).insertVersion(
                eq(1L), eq(3), eq(oldCss), any(), eq("v1으로 롤백"), eq("editor"));
    }

    @Test
    void listVersionsMarksCurrentVersion() {
        when(mapper.selectTheme(1L)).thenReturn(theme(0L));
        when(mapper.selectVersions(1L)).thenReturn(java.util.List.of(
                new CssThemeVersionInternalResponse(11L, 1L, 1, "body { color: red; }",
                        CssThemeValidator.contentHash("body { color: red; }"),
                        "테마 생성", "editor", OffsetDateTime.now())));
        var versions = service.listVersions(1L);
        assertThat(versions).hasSize(1);
        assertThat(versions.get(0).current()).isTrue();
    }

    @Test
    void previewReturnsResolvedThemeWithBasis() {
        String css = "body { color: blue; }";
        when(mapper.selectResolvedTheme(3L, 7L, false)).thenReturn(new CssThemeResolvedInternalResponse(
                2L, "메뉴 테마", css, 3, CssThemeValidator.contentHash(css), "MENU", 3L));
        var preview = service.preview(3L, 7L, false);
        assertThat(preview.scope()).isEqualTo("MENU");
        assertThat(preview.cssBody()).isEqualTo(css);
    }
}
