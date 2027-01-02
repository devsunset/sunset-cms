package com.sunset.cms.author.site.embed.controller;

import com.sunset.cms.author.site.embed.dto.request.EmbedUpsertRequest;
import com.sunset.cms.author.site.embed.dto.response.EmbedResponse;
import com.sunset.cms.author.site.embed.service.EmbedAdminService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 외부 임베드 관리자 API. */
@Tag(name = "Embed Admin", description = "외부 임베드 관리 API")
@RestController
@RequestMapping("/api/admin/site/embeds")
@RequiredArgsConstructor
public class EmbedAdminController {

    private final EmbedAdminService embedAdminService;

    @Operation(summary = "임베드 목록")
    @GetMapping
    @PreAuthorize("@perm.has('SITE_EMBED','READ')")
    public ResponseEntity<ApiResponse<List<EmbedResponse>>> list() {
        return ResponseEntity.ok(ApiResponse.ok(embedAdminService.listEmbeds()));
    }

    @Operation(summary = "임베드 등록")
    @PostMapping
    @PreAuthorize("@perm.has('SITE_EMBED','CREATE')")
    public ResponseEntity<ApiResponse<EmbedResponse>> create(
            @Valid @RequestBody EmbedUpsertRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(embedAdminService.createEmbed(request, principal)));
    }

    @Operation(summary = "임베드 수정")
    @PutMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_EMBED','UPDATE')")
    public ResponseEntity<ApiResponse<EmbedResponse>> update(
            @PathVariable long id,
            @Valid @RequestBody EmbedUpsertRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(embedAdminService.updateEmbed(id, request, principal)));
    }

    @Operation(summary = "임베드 삭제")
    @DeleteMapping("/{id}")
    @PreAuthorize("@perm.has('SITE_EMBED','DELETE')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable long id) {
        embedAdminService.deleteEmbed(id);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }
}
