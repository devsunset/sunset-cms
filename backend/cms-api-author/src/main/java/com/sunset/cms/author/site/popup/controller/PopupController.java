package com.sunset.cms.author.site.popup.controller;

import com.sunset.cms.author.site.popup.dto.request.PopupUpsertRequest;
import com.sunset.cms.author.site.popup.dto.request.PopupListRequest;
import com.sunset.cms.author.site.popup.dto.response.PopupResponse;
import com.sunset.cms.author.site.popup.service.PopupService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
 * PopupController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/popups")
@Tag(name = "Popups", description = "팝업 관리 API")
public class PopupController {
    private final PopupService popupService;

    @Operation(summary = "팝업 목록 조회", description = "조건으로 팝업 목록을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_POPUP','READ')")
    public ResponseEntity<ApiResponse<List<PopupResponse>>> list(
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String channel,
            @RequestParam(required = false) String targetPath,
            @RequestParam(required = false) String contentType,
            @RequestParam(required = false) String bodyHtml,
            @RequestParam(required = false) String imageUrl,
            @RequestParam(required = false) String linkUrl,
            @RequestParam(required = false) String dismissPolicy,
            @RequestParam(required = false) Integer dismissDays,
            @RequestParam(required = false) Integer priority,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(
                ApiResponse.ok(popupService.list(new PopupListRequest(
                        title,
                        channel,
                        targetPath,
                        contentType,
                        bodyHtml,
                        imageUrl,
                        linkUrl,
                        dismissPolicy,
                        dismissDays,
                        priority,
                        active,
                        sortBy,
                        sortDir))));
    }

    @Operation(summary = "팝업 상세 조회", description = "팝업 ID로 상세 정보를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POPUP','READ')")
    public ResponseEntity<ApiResponse<PopupResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(popupService.get(id)));
    }

    @Operation(summary = "팝업 생성", description = "새 팝업을 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_POPUP','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> create(
            @Valid @RequestBody PopupUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(popupService.create(body, authentication)));
    }

    @Operation(summary = "팝업 수정", description = "기존 팝업을 수정한다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POPUP','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable @Positive long id, @Valid @RequestBody PopupUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(popupService.update(id, body, authentication)));
    }

    @Operation(summary = "팝업 삭제", description = "팝업을 삭제한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POPUP','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(popupService.delete(id)));
    }
}
