package com.sunset.cms.author.site.css.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeCreateRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeInsertInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeRollbackRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeContentTargetInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeMenuTargetInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeResolvedInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionInternalResponse;
import com.sunset.cms.author.site.css.mapper.CssThemeMapper;
import com.sunset.cms.common.css.CssThemeValidator;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

/** CSS 테마 서비스 규칙 테스트(검증·출처·동시 수정·삭제·할당 대상·미리보기). */
class CssThemeServiceTest {

    private final CssThemeMapper mapper = mock(CssThemeMapper.class);
    private final CssThemeService service = new CssThemeService(mapper);
    private final Authentication authentication = new UsernamePasswordAuthenticationToken(
            new UserPrincipal("editor", "편집자", "ROLE_EDITOR", "EDITOR", false), null, List.of());

    private static CssThemeInternalResponse theme(long assignmentCount) {
        return theme(assignmentCount, 1, "MANUAL", "body { color: red; }");
    }

    private static CssThemeInternalResponse theme(
            long assignmentCount, int version, String source, String css) {
        return new CssThemeInternalResponse(1L, "테마", "설명", css, version,
                CssThemeValidator.contentHash(css), source, assignmentCount, 20L,
                OffsetDateTime.now(), OffsetDateTime.now());
    }

    private static void assertConflict(Throwable throwable) {
        assertThat(throwable).isInstanceOf(BusinessException.class);
        assertThat(((BusinessException) throwable).getErrorCode())
                .isEqualTo(ErrorCode.RESOURCE_CONFLICT);
        assertThat(ErrorCode.RESOURCE_CONFLICT.getHttpStatus().value()).isEqualTo(409);
    }

    @Test
    void createRejectsDangerousCssWithLineMessage() {
        CssThemeCreateRequest request = new CssThemeCreateRequest(
                "테마", null, "body { color: red; }\n@import url(https://evil.invalid/x.css);", null);
        assertThatThrownBy(() -> service.create(request, authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("2번째 줄");
        verify(mapper, never()).insertTheme(any(), any());
    }

    @Test
    void createDefaultsSourceToManualAndReturnsCssUrl() {
        when(mapper.insertTheme(any(), eq("editor"))).thenReturn(1L);
        when(mapper.selectTheme(1L)).thenReturn(theme(0L));
        var created = service.create(
                new CssThemeCreateRequest("테마", "설명", "body { color: red; }", null), authentication);
        assertThat(created.cssUrl()).isEqualTo(
                "/api/publish/css-theme/" + CssThemeValidator.contentHash("body { color: red; }") + ".css");
        assertThat(created.source()).isEqualTo("MANUAL");
        ArgumentCaptor<CssThemeInsertInternalRequest> captor =
                ArgumentCaptor.forClass(CssThemeInsertInternalRequest.class);
        verify(mapper).insertTheme(captor.capture(), eq("editor"));
        assertThat(captor.getValue().source()).isEqualTo("MANUAL");
    }

    @Test
    void createKeepsUploadSource() {
        when(mapper.insertTheme(any(), eq("editor"))).thenReturn(1L);
        when(mapper.selectTheme(1L)).thenReturn(theme(0L, 1, "UPLOAD", "body { color: red; }"));
        var created = service.create(new CssThemeCreateRequest(
                "테마", null, "body { color: red; }", "upload"), authentication);
        assertThat(created.source()).isEqualTo("UPLOAD");
        ArgumentCaptor<CssThemeInsertInternalRequest> captor =
                ArgumentCaptor.forClass(CssThemeInsertInternalRequest.class);
        verify(mapper).insertTheme(captor.capture(), eq("editor"));
        assertThat(captor.getValue().source()).isEqualTo("UPLOAD");
    }

    @Test
    void createSampleRequiresSampleBodyOnServer() {
        String css = "body { color: red; }";
        when(mapper.countSampleCss(CssThemeValidator.contentHash(css))).thenReturn(0L);
        assertThatThrownBy(() -> service.create(
                new CssThemeCreateRequest("기본", null, css, "SAMPLE"), authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("샘플 테마 본문과 달라");
        verify(mapper, never()).insertTheme(any(), any());

        when(mapper.countSampleCss(CssThemeValidator.contentHash(css))).thenReturn(1L);
        when(mapper.insertTheme(any(), eq("editor"))).thenReturn(1L);
        when(mapper.selectTheme(1L)).thenReturn(theme(0L, 1, "SAMPLE", css));
        var created = service.create(
                new CssThemeCreateRequest("기본", null, css, "SAMPLE"), authentication);
        assertThat(created.source()).isEqualTo("SAMPLE");
    }

    @Test
    void updateRejectsSourceChange() {
        when(mapper.selectTheme(1L)).thenReturn(theme(0L, 3, "UPLOAD", "body { color: red; }"));
        assertThatThrownBy(() -> service.update(1L, new CssThemeUpdateRequest(
                "테마", "설명", "body { color: red; }", "MANUAL", 3), authentication))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("출처(source)는 생성할 때 확정");
        verify(mapper, never()).updateTheme(anyLong(), any(), anyInt(), any());
    }

    @Test
    void updateRecordsNewVersionEvenWhenOnlyNameChanges() {
        String css = "body { color: red; }";
        CssThemeInternalResponse after = theme(0L, 2, "MANUAL", css);
        when(mapper.selectTheme(1L)).thenReturn(theme(0L), after);
        when(mapper.updateTheme(eq(1L), any(), eq(1), eq("editor"))).thenReturn(1);
        var updated = service.update(1L,
                new CssThemeUpdateRequest("새 이름", "설명", css, null, 1), authentication);
        assertThat(updated.version()).isEqualTo(2);
        verify(mapper).insertVersion(eq(1L), eq(2), eq(css), any(), eq("테마 수정"), eq("editor"));
    }

    @Test
    void updateWithStaleExpectedVersionIsConflict() {
        when(mapper.selectTheme(1L)).thenReturn(theme(0L, 5, "MANUAL", "body { color: red; }"));
        assertThatThrownBy(() -> service.update(1L, new CssThemeUpdateRequest(
                "테마", "설명", "body { color: blue; }", null, 4), authentication))
                .satisfies(CssThemeServiceTest::assertConflict)
                .hasMessageContaining("현재 v5");
        verify(mapper, never()).updateTheme(anyLong(), any(), anyInt(), any());
    }

    @Test
    void updateLosingRaceIsConflictNotOverwrite() {
        when(mapper.selectTheme(1L)).thenReturn(
                theme(0L), theme(0L, 2, "MANUAL", "body { color: blue; }"));
        when(mapper.updateTheme(eq(1L), any(), eq(1), eq("editor"))).thenReturn(0);
        assertThatThrownBy(() -> service.update(1L, new CssThemeUpdateRequest(
                "테마", "설명", "body { color: green; }", null, 1), authentication))
                .satisfies(CssThemeServiceTest::assertConflict);
        verify(mapper, never()).insertVersion(anyLong(), anyInt(), any(), any(), any(), any());
    }

    @Test
    void rollbackRestoresOldBodyAsNewVersion() {
        String oldCss = "body { color: green; }";
        CssThemeInternalResponse current = theme(0L, 2, "MANUAL", "body { color: blue; }");
        CssThemeInternalResponse after = theme(0L, 3, "MANUAL", oldCss);
        when(mapper.selectTheme(1L)).thenReturn(current, after);
        when(mapper.selectVersion(1L, 1)).thenReturn(new CssThemeVersionInternalResponse(
                11L, 1L, 1, oldCss, CssThemeValidator.contentHash(oldCss), "테마 생성", "editor",
                OffsetDateTime.now()));
        when(mapper.updateTheme(eq(1L), any(), eq(2), eq("editor"))).thenReturn(1);
        var rolledBack = service.rollback(1L, 1, new CssThemeRollbackRequest(2), authentication);
        assertThat(rolledBack.version()).isEqualTo(3);
        assertThat(rolledBack.cssBody()).isEqualTo(oldCss);
        verify(mapper).insertVersion(
                eq(1L), eq(3), eq(oldCss), any(), eq("v1으로 롤백"), eq("editor"));
    }

    @Test
    void rollbackWithStaleExpectedVersionIsConflict() {
        when(mapper.selectTheme(1L)).thenReturn(theme(0L, 3, "MANUAL", "body { color: blue; }"));
        assertThatThrownBy(() -> service.rollback(
                1L, 1, new CssThemeRollbackRequest(2), authentication))
                .satisfies(CssThemeServiceTest::assertConflict);
        verify(mapper, never()).selectVersion(anyLong(), anyInt());
    }

    @Test
    void deleteBlockedWhileAssignedIsConflict() {
        when(mapper.deleteTheme(1L)).thenReturn(0);
        when(mapper.selectTheme(1L)).thenReturn(theme(2L));
        assertThatThrownBy(() -> service.delete(1L))
                .satisfies(CssThemeServiceTest::assertConflict)
                .hasMessageContaining("2곳에 적용 중");
    }

    @Test
    void deleteMissingThemeIsNotFound() {
        when(mapper.deleteTheme(1L)).thenReturn(0);
        when(mapper.selectTheme(1L)).thenReturn(null);
        assertThatThrownBy(() -> service.delete(1L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("찾을 수 없습니다");
    }

    @Test
    void deleteLosingAssignmentRaceIsConflict() {
        when(mapper.deleteTheme(1L))
                .thenThrow(new DataIntegrityViolationException("fk restrict"));
        assertThatThrownBy(() -> service.delete(1L))
                .satisfies(CssThemeServiceTest::assertConflict)
                .hasMessageContaining("방금 적용되어");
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
    void listMenuTargetsReturnsMinimalMenuInfo() {
        when(mapper.selectMenuTargets()).thenReturn(List.of(
                new CssThemeMenuTargetInternalResponse(3L, null, "소개", "menu1", 1, "ACTIVE")));
        var targets = service.listMenuTargets();
        assertThat(targets).hasSize(1);
        assertThat(targets.get(0).path()).isEqualTo("menu1");
    }

    @Test
    void contentTargetResolvesSlugToId() {
        when(mapper.selectContentTargetsBySlug("menu-guide", null)).thenReturn(List.of(
                new CssThemeContentTargetInternalResponse(
                        7L, "menu-guide", "메뉴 가이드", 3L, "menu3", "PUBLISHED")));
        var target = service.findContentTarget("/menu-guide/", null);
        assertThat(target.id()).isEqualTo(7L);
        assertThat(target.siteNodePath()).isEqualTo("menu3");
    }

    @Test
    void contentTargetAmbiguousSlugIsConflict() {
        when(mapper.selectContentTargetsBySlug("guide", null)).thenReturn(List.of(
                new CssThemeContentTargetInternalResponse(7L, "guide", "가이드 A", 3L, "menu3", "PUBLISHED"),
                new CssThemeContentTargetInternalResponse(8L, "guide", "가이드 B", 4L, "menu4", "PUBLISHED")));
        assertThatThrownBy(() -> service.findContentTarget("guide", null))
                .satisfies(CssThemeServiceTest::assertConflict)
                .hasMessageContaining("2건");
    }

    @Test
    void contentTargetMissingSlugIsNotFound() {
        when(mapper.selectContentTargetsBySlug("none", null)).thenReturn(List.of());
        assertThatThrownBy(() -> service.findContentTarget("none", null))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("찾을 수 없습니다");
    }

    @Test
    void listVersionsMarksCurrentVersion() {
        when(mapper.selectTheme(1L)).thenReturn(theme(0L));
        when(mapper.selectVersions(1L)).thenReturn(List.of(
                new CssThemeVersionInternalResponse(11L, 1L, 1, "body { color: red; }",
                        CssThemeValidator.contentHash("body { color: red; }"),
                        "테마 생성", "editor", OffsetDateTime.now())));
        var versions = service.listVersions(1L);
        assertThat(versions).hasSize(1);
        assertThat(versions.get(0).current()).isTrue();
    }

    private CssThemeResolvedInternalResponse resolved(String scope, Long targetId) {
        String css = "body { color: blue; }";
        return new CssThemeResolvedInternalResponse(
                2L, "테마", css, 3, CssThemeValidator.contentHash(css), "MANUAL", scope, targetId);
    }

    @Test
    void previewLegacyReturnsResolvedThemeWithBasis() {
        when(mapper.countSiteNode(3L)).thenReturn(1L);
        when(mapper.countContent(7L)).thenReturn(1L);
        when(mapper.countMenuAncestorOfContent(7L, 3L)).thenReturn(1L);
        when(mapper.selectResolvedTheme(3L, 7L, false)).thenReturn(resolved("MENU", 3L));
        var preview = service.preview(null, null, 3L, 7L, false);
        assertThat(preview.scope()).isEqualTo("MENU");
        assertThat(preview.uiScope()).isEqualTo("MENU");
        assertThat(preview.cssBody()).isEqualTo("body { color: blue; }");
    }

    @Test
    void previewAllAndMainScopes() {
        when(mapper.selectResolvedTheme(null, null, false)).thenReturn(resolved("SITE", null));
        var all = service.preview("ALL", null, null, null, false);
        assertThat(all.scope()).isEqualTo("SITE");
        assertThat(all.uiScope()).isEqualTo("ALL");

        when(mapper.selectResolvedTheme(null, null, true)).thenReturn(resolved("HOME", null));
        var main = service.preview("MAIN", null, null, null, false);
        assertThat(main.scope()).isEqualTo("HOME");
        assertThat(main.uiScope()).isEqualTo("MAIN");
    }

    @Test
    void previewMenuAndPostScopes() {
        when(mapper.countSiteNode(3L)).thenReturn(1L);
        when(mapper.selectResolvedTheme(3L, null, false)).thenReturn(resolved("MENU", 3L));
        var menu = service.preview("MENU", 3L, null, null, false);
        assertThat(menu.uiScope()).isEqualTo("MENU");
        assertThat(menu.targetId()).isEqualTo(3L);

        when(mapper.countContent(7L)).thenReturn(1L);
        when(mapper.selectResolvedTheme(null, 7L, false)).thenReturn(resolved("CONTENT", 7L));
        var post = service.preview("POST", 7L, null, null, false);
        assertThat(post.scope()).isEqualTo("CONTENT");
        assertThat(post.uiScope()).isEqualTo("POST");
        assertThat(post.targetId()).isEqualTo(7L);
    }

    @Test
    void previewRejectsInvalidScopeCombinations() {
        assertThatThrownBy(() -> service.preview("MENU", null, null, null, false))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("targetId");
        assertThatThrownBy(() -> service.preview("ALL", 3L, null, null, false))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.preview("POST", 7L, null, null, true))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.preview("WRONG", null, null, null, false))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("ALL, MAIN, MENU, POST");
    }

    @Test
    void previewMissingTargetIsNotFoundInsteadOfSiteTheme() {
        when(mapper.countSiteNode(99L)).thenReturn(0L);
        assertThatThrownBy(() -> service.preview("MENU", 99L, null, null, false))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("공개 메뉴를 찾을 수 없습니다");
        verify(mapper, never()).selectResolvedTheme(any(), any(), eq(false));
    }

    @Test
    void previewMenuNotAncestorOfContentIsInvalid() {
        when(mapper.countSiteNode(3L)).thenReturn(1L);
        when(mapper.countContent(7L)).thenReturn(1L);
        when(mapper.countMenuAncestorOfContent(7L, 3L)).thenReturn(0L);
        assertThatThrownBy(() -> service.preview(null, null, 3L, 7L, false))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("그 메뉴 아래에 있지 않습니다");
    }
}
