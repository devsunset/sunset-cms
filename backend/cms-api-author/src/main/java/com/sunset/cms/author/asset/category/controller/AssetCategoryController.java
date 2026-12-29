package com.sunset.cms.author.asset.category.controller;

import com.sunset.cms.author.asset.category.dto.request.AssetCategoryUpsertRequest;
import com.sunset.cms.author.asset.category.dto.response.AssetCategoryResponse;
import com.sunset.cms.author.asset.category.service.AssetCategoryService;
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
 * AssetCategoryController 클래스.
 *
 * 자산 분류 CRUD API 진입점이다. 목록 조회는 자산 상세의 분류 선택·목록 필터에서도
 * 쓰이므로 ASSET_LIST READ 보유자에게도 허용하고, 등록·수정·삭제는
 * ASSET_CATEGORY 권한으로 제한한다.
 */
@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/assets/categories")
@Tag(name = "AssetCategories", description = "자산 분류 관리 API")
public class AssetCategoryController {
    private final AssetCategoryService assetCategoryService;

    @Operation(summary = "자산 분류 목록 조회",
            description = "q(코드·이름·설명 검색), active, sortBy(name/code/sortOrder/assetCount/updatedAt), sortDir로 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('ASSET_CATEGORY','READ') or @perm.has('ASSET_LIST','READ')")
    public ResponseEntity<ApiResponse<List<AssetCategoryResponse>>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(assetCategoryService.list(q, active, sortBy, sortDir)));
    }

    @Operation(summary = "자산 분류 상세 조회", description = "분류 ID로 상세 정보와 연결 자산 수를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','READ') or @perm.has('ASSET_LIST','READ')")
    public ResponseEntity<ApiResponse<AssetCategoryResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(assetCategoryService.get(id)));
    }

    @Operation(summary = "자산 분류 생성", description = "새 자산 분류를 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('ASSET_CATEGORY','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> create(
            @Valid @RequestBody AssetCategoryUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetCategoryService.create(body, authentication)));
    }

    @Operation(summary = "자산 분류 수정", description = "기존 자산 분류를 수정한다. 코드 변경은 ID 연결을 깨지 않는다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable @Positive long id,
            @Valid @RequestBody AssetCategoryUpsertRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(assetCategoryService.update(id, body, authentication)));
    }

    @Operation(summary = "자산 분류 삭제", description = "연결된 자산이 있으면 삭제를 거부한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('ASSET_CATEGORY','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(assetCategoryService.delete(id)));
    }
}
