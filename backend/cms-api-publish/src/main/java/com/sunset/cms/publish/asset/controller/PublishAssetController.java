package com.sunset.cms.publish.asset.controller;

import com.sunset.cms.publish.asset.service.PublishAssetService;
import com.sunset.cms.publish.asset.service.PublishAssetService.PublishAssetPayload;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * PublishAssetController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */
@Tag(name = "Publish Asset", description = "발행 자산 바이트 스트리밍 (공개)")
@RestController
@RequestMapping("/api/asset")
@Validated
@RequiredArgsConstructor
public class PublishAssetController {

    private static final int MAX_RESOURCE_LEN = 512;

    private final PublishAssetService publishAssetService;

    @Operation(
            summary = "자산 오브젝트 바이트 조회",
            description = "Optional auth (config). storageUuid is spec {filekey} (32 hex). "
                    + "Bytes are always from the last APPROVED snapshot. resourcePath: original filename, "
                    + "resize ({base}_{w}_{h}.ext), optimize ({base}.webp), legacy original.webp "
                    + "(alias: prefer {base}.webp then original.webp).")
    @PreAuthorize("isAnonymous() or hasAnyRole('SUPER_ADMIN','EDITOR','REVIEWER','AUTHOR','VIEWER')")
    @GetMapping("/{storageUuid}/{resourcePath}")
    public ResponseEntity<byte[]> getAssetObject(
            @PathVariable @NotBlank @Size(min = 32, max = 32) String storageUuid,
            @PathVariable @NotBlank @Size(max = MAX_RESOURCE_LEN) String resourcePath) {
        PublishAssetPayload payload = publishAssetService.load(storageUuid, resourcePath);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=3600")
                // SVG 등 스크립트를 품을 수 있는 자산을 직접 열어도 공개 도메인에서
                // 실행되지 않도록 격리한다. <img> 임베드에는 영향이 없다.
                .header("Content-Security-Policy", "sandbox")
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.data());
    }
}
