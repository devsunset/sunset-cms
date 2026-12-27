package com.sunset.cms.author.content.approvalline.controller;

import com.sunset.cms.author.content.approvalline.dto.request.ApprovalLineMePutRequest;
import com.sunset.cms.author.content.approvalline.dto.response.ApprovalLineMeResponse;
import com.sunset.cms.author.content.approvalline.service.ApprovalLineService;
import com.sunset.cms.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
/**
 * ApprovalLineController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@Tag(name = "ApprovalLine", description = "결재 라인(승인자 설정) API")
@RestController
@RequestMapping("/api/admin/content/approval-lines")
@Validated
public class ApprovalLineController {

    private final ApprovalLineService approvalLineService;

    public ApprovalLineController(ApprovalLineService approvalLineService) {
        this.approvalLineService = approvalLineService;
    }

    @Operation(summary = "내 결재 라인(USER_DEFAULT) 조회")
    @GetMapping("/me")
    @PreAuthorize("@perm.has('CONTENT','READ')")
    public ResponseEntity<ApiResponse<ApprovalLineMeResponse>> getMe(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(approvalLineService.getMe(authentication)));
    }

    @Operation(summary = "내 결재 라인(USER_DEFAULT) 저장(전체 replace)")
    @PutMapping("/me")
    @PreAuthorize("@perm.has('CONTENT','UPDATE')")
    public ResponseEntity<ApiResponse<ApprovalLineMeResponse>> putMe(
            @Valid @RequestBody ApprovalLineMePutRequest request, Authentication authentication) {
        return ResponseEntity.ok(
                ApiResponse.ok(approvalLineService.putMe(request, authentication), "결재 라인이 저장되었습니다."));
    }
}
