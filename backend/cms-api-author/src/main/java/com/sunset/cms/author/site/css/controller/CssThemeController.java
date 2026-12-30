package com.sunset.cms.author.site.css.controller;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeCreateRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeRollbackRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeValidateRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeContentTargetResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeListItemResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeMenuTargetResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemePreviewResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeValidateResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionResponse;
import com.sunset.cms.author.site.css.service.CssThemeService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * CSS 테마 관리 API(사이트 관리 > CSS 테마).
 * 조회는 전 역할, 생성·수정·삭제·할당은 편집자 이상(SITE_CSS_THEME 권한 코드)이다.
 */
@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/css-themes")
@Tag(name = "CSS Themes", description = "CSS 테마 관리 API")
public class CssThemeController {
    private final CssThemeService cssThemeService;

    @Operation(summary = "CSS 테마 목록 조회", description = "이름 검색으로 테마 목록(본문 제외)을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<List<CssThemeListItemResponse>>> list(
            @RequestParam(required = false) String name) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.list(name)));
    }

    @Operation(summary = "CSS 테마 할당 목록 조회",
            description = "전체·메인·메뉴·게시물 범위별 현재 할당을 조회한다.")
    @GetMapping("/assignments")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<List<CssThemeAssignmentResponse>>> listAssignments() {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.listAssignments()));
    }

    @Operation(summary = "CSS 테마 메뉴 할당 대상 조회",
            description = "메뉴 범위 할당에 쓸 공개 메뉴 목록(id·이름·경로)을 조회한다. "
                    + "콘텐츠 권한 없이 SITE_CSS_THEME 조회 권한만으로 선택지를 만들 수 있다.")
    @GetMapping("/menu-targets")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<List<CssThemeMenuTargetResponse>>> listMenuTargets() {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.listMenuTargets()));
    }

    @Operation(summary = "CSS 테마 게시물 할당 대상 조회",
            description = "slug로 게시물 할당 대상(id·제목·소속 메뉴)을 찾는다. 같은 slug가 여러 메뉴 아래 "
                    + "있으면 409이며, siteNodeId를 함께 보내 대상을 특정한다.")
    @GetMapping("/content-target")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<CssThemeContentTargetResponse>> findContentTarget(
            @RequestParam @NotBlank String slug,
            @RequestParam(required = false) @Positive Long siteNodeId) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.findContentTarget(slug, siteNodeId)));
    }

    @Operation(summary = "CSS 테마 미리보기 조회",
            description = "실제 적용될 테마를 조회한다. scope=ALL은 전체만, MAIN은 메인>전체, "
                    + "MENU는 메뉴(상위 상속)>전체, POST는 게시물>메뉴(상위 상속)>전체로 해석하며 "
                    + "MENU·POST는 targetId가 필수다. scope 없이 menuId·contentId·home 조합도 허용한다. "
                    + "없으면 data가 null이다.")
    @GetMapping("/preview")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<CssThemePreviewResponse>> preview(
            @RequestParam(required = false) String scope,
            @RequestParam(required = false) @Positive Long targetId,
            @RequestParam(required = false) @Positive Long menuId,
            @RequestParam(required = false) @Positive Long contentId,
            @RequestParam(required = false, defaultValue = "false") boolean home) {
        return ResponseEntity.ok(ApiResponse.ok(
                cssThemeService.preview(scope, targetId, menuId, contentId, home)));
    }

    @Operation(summary = "CSS 테마 상세 조회", description = "테마 ID로 CSS 본문까지 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<CssThemeResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.get(id)));
    }

    @Operation(summary = "CSS 저장 전 검사",
            description = "외부 @import·스크립트 URL 등 차단 규칙과 512KB 제한을 줄 번호·쉬운 설명으로 알려준다.")
    @PostMapping("/validate")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<CssThemeValidateResponse>> validate(
            @Valid @RequestBody CssThemeValidateRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.validate(body.cssBody())));
    }

    @Operation(summary = "CSS 테마 생성",
            description = "보안 검사를 통과한 새 테마를 생성한다. source(SAMPLE·UPLOAD·MANUAL)는 생성 시 "
                    + "확정되며 생략하면 MANUAL이다. SAMPLE은 내장 샘플 본문과 같을 때만 허용한다.")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_CSS_THEME','CREATE')")
    public ResponseEntity<ApiResponse<CssThemeResponse>> create(
            @Valid @RequestBody CssThemeCreateRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.create(body, authentication)));
    }

    @Operation(summary = "CSS 테마 수정",
            description = "테마를 수정한다. 모든 수정에서 버전이 1 오르며, expectedVersion이 현재 버전과 "
                    + "다르면 동시 수정으로 보고 409를 반환한다. source는 바꿀 수 없다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','UPDATE')")
    public ResponseEntity<ApiResponse<CssThemeResponse>> update(
            @PathVariable @Positive long id, @Valid @RequestBody CssThemeUpdateRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.update(id, body, authentication)));
    }

    @Operation(summary = "CSS 테마 버전 이력 조회",
            description = "생성·수정·롤백 때마다 기록된 본문 스냅샷을 최신순으로 조회한다.")
    @GetMapping("/{id}/versions")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','READ')")
    public ResponseEntity<ApiResponse<List<CssThemeVersionResponse>>> listVersions(
            @PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.listVersions(id)));
    }

    @Operation(summary = "CSS 테마 롤백",
            description = "옛 버전 본문으로 되돌린다. 이력은 지우지 않고 새 버전으로 기록되며, "
                    + "expectedVersion이 현재 버전과 다르면 409를 반환한다.")
    @PostMapping("/{id}/versions/{version}/rollback")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','UPDATE')")
    public ResponseEntity<ApiResponse<CssThemeResponse>> rollback(
            @PathVariable @Positive long id,
            @PathVariable @Positive int version,
            @Valid @RequestBody CssThemeRollbackRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(
                cssThemeService.rollback(id, version, body, authentication)));
    }

    @Operation(summary = "CSS 테마 삭제",
            description = "적용 중인 테마는 삭제할 수 없어 409를 반환한다. 먼저 할당을 해제해야 한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.delete(id)));
    }

    @Operation(summary = "CSS 테마 할당 설정",
            description = "범위·대상에 테마를 적용한다. 같은 범위·대상의 기존 할당은 교체된다.")
    @PutMapping("/assignments")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','UPDATE')")
    public ResponseEntity<ApiResponse<CssThemeAssignmentResponse>> assign(
            @Valid @RequestBody CssThemeAssignmentRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.assign(body, authentication)));
    }

    @Operation(summary = "CSS 테마 할당 해제",
            description = "범위·대상의 할당을 해제한다. 하위 메뉴·게시물은 상위 범위 테마를 다시 상속한다.")
    @DeleteMapping("/assignments")
    @PreAuthorize("@perm.has('SITE_CSS_THEME','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> unassign(
            @RequestParam String scope,
            @RequestParam(required = false) @Positive Long targetId) {
        return ResponseEntity.ok(ApiResponse.ok(cssThemeService.unassign(scope, targetId)));
    }
}
