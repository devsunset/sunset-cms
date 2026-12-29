package com.sunset.cms.author.site.post.controller;

import com.sunset.cms.author.site.post.dto.request.PostGroupUpsertRequest;
import com.sunset.cms.author.site.post.dto.request.PostUpsertRequest;
import com.sunset.cms.author.site.post.dto.response.PostGroupResponse;
import com.sunset.cms.author.site.post.dto.response.PostResponse;
import com.sunset.cms.author.site.post.service.PostService;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/**
 * PostController 클래스.
 *
 * HTTP 요청을 받아 입력값을 확인하고 서비스 계층으로 위임하는 API 진입점이다.
 * 권한 정책(@PreAuthorize)과 응답 규약(ApiResponse) 적용 여부를 이 계층에서 명확히 드러낸다.
 */

@RestController
@Validated
@RequiredArgsConstructor
@RequestMapping("/api/admin/site/posts")
@Tag(name = "Posts", description = "게시물/게시물 그룹 관리 API")
public class PostController {
    private final PostService postService;

    @Operation(summary = "게시물 그룹 목록 조회", description = "게시물 그룹 목록을 조회한다.")
    @GetMapping("/groups")
    @PreAuthorize("@perm.has('SITE_POST','READ')")
    public ResponseEntity<ApiResponse<List<PostGroupResponse>>> listGroups() {
        return ResponseEntity.ok(ApiResponse.ok(postService.listGroups()));
    }

    @Operation(summary = "게시물 그룹 생성", description = "새 게시물 그룹을 생성한다.")
    @PostMapping("/groups")
    @PreAuthorize("@perm.has('SITE_POST','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> createGroup(
            @Valid @RequestBody PostGroupUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(postService.createGroup(body, authentication)));
    }

    @Operation(summary = "게시물 그룹 수정", description = "기존 게시물 그룹을 수정한다.")
    @PutMapping("/groups/{id}")
    @PreAuthorize("@perm.has('SITE_POST','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> updateGroup(
            @PathVariable @Positive long id,
            @Valid @RequestBody PostGroupUpsertRequest body,
            Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(postService.updateGroup(id, body, authentication)));
    }

    @Operation(summary = "게시물 그룹 삭제", description = "게시물 그룹을 삭제한다.")
    @DeleteMapping("/groups/{id}")
    @PreAuthorize("@perm.has('SITE_POST','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> deleteGroup(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(postService.deleteGroup(id)));
    }

    @Operation(summary = "게시물 목록 조회", description = "조건으로 게시물 목록을 조회한다.")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_POST','READ')")
    public ResponseEntity<ApiResponse<List<PostResponse>>> listPosts(
            @RequestParam(required = false) String groupCode,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer viewCount,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir) {
        return ResponseEntity.ok(ApiResponse.ok(
                postService.listPosts(groupCode, title, status, viewCount, sortBy, sortDir)));
    }

    @Operation(summary = "게시물 상세 조회", description = "게시물 ID로 상세 정보를 조회한다.")
    @GetMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POST','READ')")
    public ResponseEntity<ApiResponse<PostResponse>> getPost(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(postService.getPost(id)));
    }

    @Operation(summary = "게시물 생성", description = "새 게시물을 생성한다.")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_POST','CREATE')")
    public ResponseEntity<ApiResponse<Boolean>> createPost(
            @Valid @RequestBody PostUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(postService.createPost(body, authentication)));
    }

    @Operation(summary = "게시물 수정", description = "기존 게시물을 수정한다.")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POST','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> updatePost(
            @PathVariable @Positive long id, @Valid @RequestBody PostUpsertRequest body, Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(postService.updatePost(id, body, authentication)));
    }

    @Operation(summary = "게시물 삭제", description = "게시물을 삭제한다.")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_POST','DELETE')")
    public ResponseEntity<ApiResponse<Boolean>> deletePost(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(postService.deletePost(id)));
    }

    @Operation(summary = "게시물 조회수 증가", description = "게시물 조회수를 1 증가시킨다.")
    @PatchMapping("/{id}/view-count")
    @PreAuthorize("@perm.has('SITE_POST','UPDATE')")
    public ResponseEntity<ApiResponse<Boolean>> incrementPostViewCount(@PathVariable @Positive long id) {
        return ResponseEntity.ok(ApiResponse.ok(postService.incrementPostViewCount(id)));
    }
}
