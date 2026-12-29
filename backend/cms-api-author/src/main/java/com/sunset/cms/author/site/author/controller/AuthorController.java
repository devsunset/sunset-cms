package com.sunset.cms.author.site.author.controller;

import com.sunset.cms.author.site.author.dto.request.AuthorUpsertRequest;
import com.sunset.cms.author.site.author.dto.response.AuthorMappedPostResponse;
import com.sunset.cms.author.site.author.dto.response.AuthorResponse;
import com.sunset.cms.author.site.author.service.AuthorService;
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
 * AuthorController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/authors")
@Tag(name = "Authors", description = "저자 관리 API")
public class AuthorController {
    private final AuthorService authorService;

    @Operation(summary = "저자 목록 조회", description = "조건으로 저자 목록을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_AUTHOR','READ')")
    public ResponseEntity<ApiResponse<List<AuthorResponse>>> list(
            @RequestParam(required = false) String displayName,
            @RequestParam(required = false) String organization,
            @RequestParam(required = false) String positionName,
            @RequestParam(required = false) String profileImageUrl,
            @RequestParam(required = false) String bio,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(
                authorService.list(displayName, organization, positionName, profileImageUrl, bio, active,
                        sortBy, sortDir)));
    }

    @Operation(summary = "저자 상세 조회", description = "저자 ID로 상세 정보를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_AUTHOR','READ')")
    public ResponseEntity<ApiResponse<AuthorResponse>> get(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(authorService.get(id)));
    }

    @Operation(summary = "저자 생성", description = "새 저자를 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_AUTHOR','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> create(
            @Valid @RequestBody AuthorUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(authorService.create(body, authentication)));
    }

    @Operation(summary = "저자 수정", description = "기존 저자를 수정한다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_AUTHOR','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> update(
            @PathVariable @Positive long id, @Valid @RequestBody AuthorUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(authorService.update(id, body, authentication)));
    }

    @Operation(summary = "저자 삭제", description = "저자를 삭제한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_AUTHOR','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> delete(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(authorService.delete(id)));
    }

    @Operation(summary = "저자 매핑 게시물 조회", description = "저자와 매핑된 게시물 목록을 조회한다.")
    @GetMapping("/{id}/posts")
    @PreAuthorize("@perm.has('SITE_AUTHOR','READ')")
    public ResponseEntity<ApiResponse<List<AuthorMappedPostResponse>>> listMappedPosts(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(authorService.listMappedPosts(id)));
    }
}
