package com.sunset.cms.author.site.css.service;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeInsertInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeListRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpsertRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeListItemResponse;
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
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * CSS 테마 관리 서비스.
 * 저장 전 보안 검증(외부 @import·스크립트 URL 등 차단, 512KB 제한)과
 * 할당 범위·대상 존재 검사를 여기서 보장하고, 해시는 본문에서 계산한다.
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
    public CssThemeResponse create(CssThemeUpsertRequest body, Authentication authentication) {
        String cssBody = requireValidCss(body.cssBody());
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(cssBody);
        Long id = cssThemeMapper.insertTheme(new CssThemeInsertInternalRequest(
                body.name().trim(), CommonUtil.blankToNull(body.description()), cssBody,
                contentHash), userId);
        cssThemeMapper.insertVersion(id, 1, cssBody, contentHash, "테마 생성", userId);
        return CssThemeResponse.from(requireTheme(id));
    }

    @Transactional
    public CssThemeResponse update(long id, CssThemeUpsertRequest body, Authentication authentication) {
        CssThemeInternalResponse before = requireTheme(id);
        String cssBody = requireValidCss(body.cssBody());
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(cssBody);
        if (cssThemeMapper.updateTheme(id, new CssThemeUpdateInternalRequest(
                body.name().trim(), CommonUtil.blankToNull(body.description()), cssBody,
                contentHash), userId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        CssThemeInternalResponse after = requireTheme(id);
        if (!cssBody.equals(before.cssBody())) {
            cssThemeMapper.insertVersion(
                    id, after.version(), cssBody, contentHash, "테마 수정", userId);
        }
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

    /** 옛 버전 본문으로 되돌린다. 이력을 지우지 않고 새 버전으로 기록한다. */
    @Transactional
    public CssThemeResponse rollback(long id, int version, Authentication authentication) {
        CssThemeInternalResponse theme = requireTheme(id);
        CssThemeVersionInternalResponse target = cssThemeMapper.selectVersion(id, version);
        if (target == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "되돌릴 버전을 찾을 수 없습니다. 버전 이력에서 다시 선택해 주세요.");
        }
        if (target.cssBody().equals(theme.cssBody())) {
            return CssThemeResponse.from(theme);
        }
        String userId = requireUserId(authentication);
        String contentHash = CssThemeValidator.contentHash(target.cssBody());
        if (cssThemeMapper.updateTheme(id, new CssThemeUpdateInternalRequest(
                theme.name(), theme.description(), target.cssBody(), contentHash), userId) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        CssThemeInternalResponse after = requireTheme(id);
        cssThemeMapper.insertVersion(id, after.version(), target.cssBody(), contentHash,
                "v" + version + "으로 롤백", userId);
        return CssThemeResponse.from(after);
    }

    @Transactional
    public boolean delete(long id) {
        CssThemeInternalResponse theme = requireTheme(id);
        long assigned = theme.assignmentCount() == null ? 0L : theme.assignmentCount();
        if (assigned > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "이 테마는 " + assigned + "곳에 적용 중이라 삭제할 수 없습니다. "
                            + "먼저 할당을 해제하거나 다른 테마로 바꿔 주세요.");
        }
        if (cssThemeMapper.deleteTheme(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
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
        cssThemeMapper.upsertAssignment(
                new CssThemeAssignmentRequest(scope, targetId, body.themeId()),
                requireUserId(authentication));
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

    /** 게시물·메뉴·메인·전체 우선순위로 실제 적용될 테마를 미리 본다. 없으면 null. */
    @Transactional(readOnly = true)
    public CssThemePreviewResponse preview(Long menuId, Long contentId, boolean home) {
        return CssThemePreviewResponse.from(cssThemeMapper.selectResolvedTheme(menuId, contentId, home));
    }

    private CssThemeInternalResponse requireTheme(long id) {
        CssThemeInternalResponse row = cssThemeMapper.selectTheme(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "CSS 테마를 찾을 수 없습니다. 목록에서 다시 선택해 주세요.");
        }
        return row;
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
