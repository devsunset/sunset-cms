package com.sunset.cms.author.site.css.service;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeCreateRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeInsertInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeListRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeRollbackRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeContentTargetInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeContentTargetResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeListItemResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeMenuTargetResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemePreviewResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeValidateResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionResponse;
import com.sunset.cms.author.site.css.mapper.CssThemeMapper;
import com.sunset.cms.common.css.CssThemeValidationError;
import com.sunset.cms.common.css.CssThemeValidator;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * CSS 테마 관리 서비스.
 * 저장 전 보안 검증(외부 @import·스크립트 URL 등 차단, 512KB 제한)과
 * 할당 범위·대상 존재 검사를 여기서 보장하고, 해시는 본문에서 계산한다.
 * 수정·롤백은 expectedVersion이 현재 version과 같을 때만 반영하고
 * 모든 수정에서 version이 1씩 올라 동시 수정을 덮어쓰지 않는다.
 * 출처(source)는 생성 시 확정되며 SAMPLE은 내장 샘플 본문인지 서버가 검증한다.
 */
@Service
@RequiredArgsConstructor
public class CssThemeService {
    private final CssThemeMapper cssThemeMapper;

    @Transactional(readOnly = true)
    public List<CssThemeListItemResponse> list(String name) {
        List<CssThemeInternalResponse> rows =
                cssThemeMapper.selectThemes(new CssThemeListRequest(CommonUtil.blankToNull(name)));
        return CssThemeListItemResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public CssThemeResponse get(long id) {
        return CssThemeResponse.from(requireTheme(id));
    }

    @Transactional
    public CssThemeResponse create(CssThemeCreateRequest body, Authentication authentication) {
        String cssBody = requireValidCss(body.cssBody());
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(cssBody);
        String source = normalizeSource(body.source());
        if ("SAMPLE".equals(source) && cssThemeMapper.countSampleCss(contentHash) <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "샘플 테마 본문과 달라 SAMPLE 출처로 등록할 수 없습니다. "
                            + "직접 편집(MANUAL)이나 업로드(UPLOAD)로 등록해 주세요.");
        }
        Long id = cssThemeMapper.insertTheme(new CssThemeInsertInternalRequest(
                body.name().trim(), CommonUtil.blankToNull(body.description()), cssBody,
                contentHash, source), userId);
        insertVersion(id, 1, cssBody, contentHash, "테마 생성", userId);
        return CssThemeResponse.from(requireTheme(id));
    }

    @Transactional
    public CssThemeResponse update(long id, CssThemeUpdateRequest body, Authentication authentication) {
        CssThemeInternalResponse before = requireTheme(id);
        requireExpectedVersion(before, body.expectedVersion());
        requireSourceUnchanged(before, body.source());
        String cssBody = requireValidCss(body.cssBody());
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(cssBody);
        if (cssThemeMapper.updateTheme(id, new CssThemeUpdateInternalRequest(
                body.name().trim(), CommonUtil.blankToNull(body.description()), cssBody,
                contentHash), body.expectedVersion(), userId) <= 0) {
            throw updateConflict(id);
        }
        CssThemeInternalResponse after = requireTheme(id);
        insertVersion(id, after.version(), cssBody, contentHash, "테마 수정", userId);
        return CssThemeResponse.from(after);
    }

    /** 버전 이력(최신순). 이력이 없는 기존 테마는 현재 본문을 첫 행으로 보여준다. */
    @Transactional(readOnly = true)
    public List<CssThemeVersionResponse> listVersions(long id) {
        CssThemeInternalResponse theme = requireTheme(id);
        List<CssThemeVersionInternalResponse> rows = cssThemeMapper.selectVersions(id);
        if (rows == null || rows.isEmpty()) {
            return List.of(new CssThemeVersionResponse(
                    null, id, theme.version(), theme.cssBody(), theme.contentHash(),
                    "현재 버전", null, theme.updatedAt(), true));
        }
        return CssThemeVersionResponse.fromList(rows, theme.version());
    }

    /**
     * 옛 버전 본문으로 되돌린다. 이력을 지우지 않고 새 버전으로 기록하며,
     * 본문이 현재와 같아도 롤백 자체를 수정으로 보아 version이 오른다.
     */
    @Transactional
    public CssThemeResponse rollback(
            long id, int version, CssThemeRollbackRequest body, Authentication authentication) {
        CssThemeInternalResponse theme = requireTheme(id);
        requireExpectedVersion(theme, body.expectedVersion());
        CssThemeVersionInternalResponse target = cssThemeMapper.selectVersion(id, version);
        if (target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "되돌릴 버전을 찾을 수 없습니다. 버전 이력에서 다시 선택해 주세요.");
        }
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(target.cssBody());
        if (cssThemeMapper.updateTheme(id, new CssThemeUpdateInternalRequest(
                theme.name(), theme.description(), target.cssBody(), contentHash),
                body.expectedVersion(), userId) <= 0) {
            throw updateConflict(id);
        }
        CssThemeInternalResponse after = requireTheme(id);
        insertVersion(id, after.version(), target.cssBody(), contentHash,
                "v" + version + "으로 롤백", userId);
        return CssThemeResponse.from(after);
    }

    /**
     * 적용 중인 테마는 삭제할 수 없다. 검사와 삭제를 한 문장으로 묶고
     * 할당 FK(RESTRICT)가 동시 할당과의 경합을 막으므로, 경합에서 지면
     * 적용 중이라는 409로 알린다.
     */
    @Transactional
    public boolean delete(long id) {
        int deleted;
        try {
            deleted = cssThemeMapper.deleteTheme(id);
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "이 테마가 방금 적용되어 삭제할 수 없습니다. 먼저 할당을 해제하거나 다른 테마로 바꿔 주세요.", e);
        }
        if (deleted > 0) {
            return true;
        }
        CssThemeInternalResponse theme = cssThemeMapper.selectTheme(id);
        if (theme == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "CSS 테마를 찾을 수 없습니다. 목록에서 다시 선택해 주세요.");
        }
        long assigned = theme.assignmentCount() == null ? 0L : theme.assignmentCount();
        throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                "이 테마는 " + assigned + "곳에 적용 중이라 삭제할 수 없습니다. "
                        + "먼저 할당을 해제하거나 다른 테마로 바꿔 주세요.");
    }

    /** 저장 전 검사. 오류가 있어도 예외가 아니라 줄 번호 목록으로 돌려준다. */
    public CssThemeValidateResponse validate(String cssBody) {
        return CssThemeValidateResponse.from(CssThemeValidator.validate(cssBody));
    }

    @Transactional(readOnly = true)
    public List<CssThemeAssignmentResponse> listAssignments() {
        return CssThemeAssignmentResponse.fromList(cssThemeMapper.selectAssignments());
    }

    @Transactional
    public CssThemeAssignmentResponse assign(CssThemeAssignmentRequest body, Authentication authentication) {
        String scope = body.scope().trim().toUpperCase(Locale.ROOT);
        Long targetId = requireTarget(scope, body.targetId());
        requireTheme(body.themeId());
        try {
            cssThemeMapper.upsertAssignment(
                    new CssThemeAssignmentRequest(scope, targetId, body.themeId()),
                    requireUserId(authentication));
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "선택한 CSS 테마가 방금 삭제되어 적용할 수 없습니다. 목록에서 다시 선택해 주세요.", e);
        }
        return CssThemeAssignmentResponse.from(cssThemeMapper.selectAssignment(scope, targetId));
    }

    @Transactional
    public boolean unassign(String scope, Long targetId) {
        String normalizedScope = normalizeScope(scope);
        Long normalizedTargetId = requireTargetShape(normalizedScope, targetId);
        if (cssThemeMapper.deleteAssignment(normalizedScope, normalizedTargetId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "해제할 CSS 테마 할당이 없습니다. 이미 해제됐는지 목록에서 확인해 주세요.");
        }
        return true;
    }

    /**
     * 메뉴 할당 대상 목록. 콘텐츠 권한이 없어도 CSS 테마 조회 권한만으로
     * 메뉴 선택지를 만들 수 있게 최소 정보만 돌려준다.
     */
    @Transactional(readOnly = true)
    public List<CssThemeMenuTargetResponse> listMenuTargets() {
        return CssThemeMenuTargetResponse.fromList(cssThemeMapper.selectMenuTargets());
    }

    /**
     * slug로 게시물 할당 대상을 찾는다. slug는 메뉴 범위에서만 유일하므로
     * 같은 slug가 여럿이면 임의로 고르지 않고 409로 알린다. 그때는
     * siteNodeId를 함께 보내 대상을 특정한다.
     */
    @Transactional(readOnly = true)
    public CssThemeContentTargetResponse findContentTarget(String slug, Long siteNodeId) {
        String normalized = normalizeSlug(slug);
        List<CssThemeContentTargetInternalResponse> rows =
                cssThemeMapper.selectContentTargetsBySlug(normalized, siteNodeId);
        if (rows == null || rows.isEmpty()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "slug '" + normalized + "'인 게시물을 찾을 수 없습니다. slug를 확인해 주세요.");
        }
        if (rows.size() > 1) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "slug '" + normalized + "'인 게시물이 " + rows.size()
                            + "건이라 대상을 특정할 수 없습니다. 메뉴(siteNodeId)를 함께 선택해 주세요.");
        }
        return CssThemeContentTargetResponse.from(rows.get(0));
    }

    /**
     * 실제 적용될 테마를 미리 본다. 없으면 null.
     * scope(ALL·MAIN·MENU·POST, 백엔드 표기 SITE·HOME·MENU·CONTENT도 허용)를
     * 주면 그 범위 기준으로 해석한다: ALL은 전체만, MAIN은 메인>전체,
     * MENU는 메뉴(상위 상속)>전체, POST는 게시물>메뉴(상위 상속)>전체이며
     * MENU·POST는 targetId가 필수다. scope가 없으면 기존
     * menuId·contentId·home 조합으로 해석한다.
     */
    @Transactional(readOnly = true)
    public CssThemePreviewResponse preview(
            String scope, Long targetId, Long menuId, Long contentId, boolean home) {
        if (scope != null && !scope.isBlank()) {
            return previewByScope(scope, targetId, menuId, contentId, home);
        }
        if (targetId != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "targetId는 scope(MENU·POST)와 함께 보내야 합니다.");
        }
        requirePreviewTargets(menuId, contentId);
        return CssThemePreviewResponse.from(cssThemeMapper.selectResolvedTheme(menuId, contentId, home));
    }

    private CssThemePreviewResponse previewByScope(
            String scope, Long targetId, Long menuId, Long contentId, boolean home) {
        String normalized = normalizePreviewScope(scope);
        switch (normalized) {
            case "ALL" -> {
                requireNoPreviewTarget(normalized, targetId, menuId, contentId, home);
                return CssThemePreviewResponse.from(
                        cssThemeMapper.selectResolvedTheme(null, null, false));
            }
            case "MAIN" -> {
                requireNoPreviewTarget(normalized, targetId, menuId, contentId, home);
                return CssThemePreviewResponse.from(
                        cssThemeMapper.selectResolvedTheme(null, null, true));
            }
            case "MENU" -> {
                Long resolvedMenuId = requireScopedTargetId(normalized, targetId, menuId);
                if (contentId != null || home) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT,
                            "MENU 범위는 contentId·home 없이 targetId(메뉴 id)만 보내야 합니다.");
                }
                requirePreviewTargets(resolvedMenuId, null);
                return CssThemePreviewResponse.from(
                        cssThemeMapper.selectResolvedTheme(resolvedMenuId, null, false));
            }
            case "POST" -> {
                Long resolvedContentId = requireScopedTargetId(normalized, targetId, contentId);
                if (home) {
                    throw new BusinessException(ErrorCode.INVALID_INPUT,
                            "POST 범위는 home 없이 targetId(게시물 id)만 보내야 합니다.");
                }
                requirePreviewTargets(menuId, resolvedContentId);
                return CssThemePreviewResponse.from(
                        cssThemeMapper.selectResolvedTheme(menuId, resolvedContentId, false));
            }
            default -> throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "scope는 ALL, MAIN, MENU, POST 중 하나여야 합니다.");
        }
    }

    /** 미리보기 대상이 실제로 있는지 확인한다. 없는 대상에 전체 테마를 조용히 돌려주지 않는다. */
    private void requirePreviewTargets(Long menuId, Long contentId) {
        if (menuId != null && cssThemeMapper.countSiteNode(menuId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "선택한 공개 메뉴를 찾을 수 없습니다. 메뉴 목록에서 다시 선택해 주세요.");
        }
        if (contentId != null && cssThemeMapper.countContent(contentId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "선택한 게시물을 찾을 수 없습니다. 게시물 목록에서 다시 선택해 주세요.");
        }
        if (menuId != null && contentId != null
                && cssThemeMapper.countMenuAncestorOfContent(contentId, menuId) <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "선택한 게시물은 그 메뉴 아래에 있지 않습니다. 게시물이 속한 메뉴를 선택해 주세요.");
        }
    }

    private static void requireNoPreviewTarget(
            String scope, Long targetId, Long menuId, Long contentId, boolean home) {
        if (targetId != null || menuId != null || contentId != null || home) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    scope + " 범위는 대상 없이 scope만 보내야 합니다.");
        }
    }

    private static Long requireScopedTargetId(String scope, Long targetId, Long aliasId) {
        if (targetId != null && aliasId != null && !targetId.equals(aliasId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    scope + " 범위의 targetId와 대상 id가 서로 다릅니다. 하나만 보내 주세요.");
        }
        Long resolved = targetId != null ? targetId : aliasId;
        if (resolved == null || resolved <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    scope + " 범위는 targetId를 함께 보내야 합니다.");
        }
        return resolved;
    }

    private static String normalizePreviewScope(String scope) {
        return switch (scope.trim().toUpperCase(Locale.ROOT)) {
            case "ALL", "SITE" -> "ALL";
            case "MAIN", "HOME" -> "MAIN";
            case "MENU" -> "MENU";
            case "POST", "CONTENT" -> "POST";
            default -> throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "scope는 ALL, MAIN, MENU, POST 중 하나여야 합니다.");
        };
    }

    private CssThemeInternalResponse requireTheme(long id) {
        CssThemeInternalResponse row = cssThemeMapper.selectTheme(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "CSS 테마를 찾을 수 없습니다. 목록에서 다시 선택해 주세요.");
        }
        return row;
    }

    private static void requireExpectedVersion(CssThemeInternalResponse theme, Integer expectedVersion) {
        if (expectedVersion == null || !expectedVersion.equals(theme.version())) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "다른 사용자가 먼저 이 테마를 수정했습니다(현재 v" + theme.version()
                            + "). 최신 내용을 불러온 뒤 다시 수정해 주세요.");
        }
    }

    /** 조건부 수정이 0건이면 삭제(404)와 동시 수정(409)을 구분해 알린다. */
    private BusinessException updateConflict(long id) {
        CssThemeInternalResponse current = cssThemeMapper.selectTheme(id);
        if (current == null) {
            return new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "CSS 테마를 찾을 수 없습니다. 목록에서 다시 선택해 주세요.");
        }
        return new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                "다른 사용자가 먼저 이 테마를 수정했습니다(현재 v" + current.version()
                        + "). 최신 내용을 불러온 뒤 다시 수정해 주세요.");
    }

    private void insertVersion(long themeId, int version, String cssBody, String contentHash,
                               String note, String userId) {
        try {
            cssThemeMapper.insertVersion(themeId, version, cssBody, contentHash, note, userId);
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.RESOURCE_CONFLICT,
                    "다른 사용자가 먼저 이 테마를 수정했습니다. 최신 내용을 불러온 뒤 다시 수정해 주세요.", e);
        }
    }

    private static String normalizeSource(String source) {
        if (source == null || source.isBlank()) {
            return "MANUAL";
        }
        String normalized = source.trim().toUpperCase(Locale.ROOT);
        if (!List.of("SAMPLE", "UPLOAD", "MANUAL").contains(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "source는 SAMPLE, UPLOAD, MANUAL 중 하나여야 합니다.");
        }
        return normalized;
    }

    private static void requireSourceUnchanged(CssThemeInternalResponse theme, String source) {
        if (source == null || source.isBlank()) {
            return;
        }
        if (!normalizeSource(source).equals(theme.source())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "테마 출처(source)는 생성할 때 확정되어 바꿀 수 없습니다. 현재 출처는 "
                            + theme.source() + "입니다.");
        }
    }

    private static String normalizeSlug(String slug) {
        String normalized = slug == null ? "" : slug.trim();
        while (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        if (normalized.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "적용할 게시물 slug를 입력해 주세요.");
        }
        return normalized;
    }

    private static String requireValidCss(String cssBody) {
        List<CssThemeValidationError> errors = CssThemeValidator.validate(cssBody);
        if (!errors.isEmpty()) {
            String message = errors.get(0).message();
            if (errors.size() > 1) {
                message += " (외 " + (errors.size() - 1) + "건 더 있습니다. 저장 전 검사로 전체를 확인해 주세요.)";
            }
            throw new BusinessException(ErrorCode.INVALID_INPUT, message);
        }
        return cssBody;
    }

    /** 할당 대상이 실제로 있는지까지 확인한다(없는 메뉴·게시물에 할당해 조용히 묻히는 것 방지). */
    private Long requireTarget(String scope, Long targetId) {
        Long normalizedTargetId = requireTargetShape(scope, targetId);
        if ("MENU".equals(scope) && cssThemeMapper.countSiteNode(normalizedTargetId) <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "선택한 공개 메뉴를 찾을 수 없습니다. 메뉴 목록에서 다시 선택해 주세요.");
        }
        if ("CONTENT".equals(scope) && cssThemeMapper.countContent(normalizedTargetId) <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "선택한 게시물을 찾을 수 없습니다. 게시물 목록에서 다시 선택해 주세요.");
        }
        return normalizedTargetId;
    }

    private static Long requireTargetShape(String scope, Long targetId) {
        boolean needsTarget = "MENU".equals(scope) || "CONTENT".equals(scope);
        if (needsTarget && (targetId == null || targetId <= 0)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "메뉴·게시물 범위는 적용할 대상을 함께 선택해야 합니다.");
        }
        if (!needsTarget && targetId != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "전체·메인 범위는 대상을 선택하지 않습니다. 대상 선택을 비워 주세요.");
        }
        return needsTarget ? targetId : null;
    }

    private static String normalizeScope(String scope) {
        String normalized = scope == null ? "" : scope.trim().toUpperCase(Locale.ROOT);
        if (!List.of("SITE", "HOME", "MENU", "CONTENT").contains(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "scope는 SITE, HOME, MENU, CONTENT 중 하나여야 합니다.");
        }
        return normalized;
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(
                authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
