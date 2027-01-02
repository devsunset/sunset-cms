package com.sunset.cms.author.system.backup.controller;

import com.sunset.cms.author.system.backup.dto.request.BackupExportRequest;
import com.sunset.cms.author.system.backup.dto.response.BackupHistoryResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupPreviewResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRestoreResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupSummaryResponse;
import com.sunset.cms.author.system.backup.service.BackupService;
import com.sunset.cms.common.dto.response.ApiResponse;
import com.sunset.cms.infra.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * 백업·복원 API. 권한은 SYSTEM_BACKUP 코드로 관리하며 기본은 최고 관리자만
 * 부여되고, 권한 부여 메뉴에서 역할별로 위임할 수 있다.
 * READ=요약·이력, CREATE=내보내기, UPDATE=미리보기·복원.
 */
@Tag(name = "Backup", description = "콘텐츠·자산 메타데이터 백업·복원 API")
@RestController
@RequestMapping("/api/system/backup")
@RequiredArgsConstructor
public class BackupController {

    private final BackupService backupService;

    @Operation(summary = "백업 요약", description = "현재 콘텐츠·자산 규모와 최근 백업·복원 시각.")
    @PreAuthorize("@perm.has('SYSTEM_BACKUP','READ')")
    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<BackupSummaryResponse>> summary() {
        return ResponseEntity.ok(ApiResponse.ok(backupService.summary()));
    }

    @Operation(summary = "백업·복원 이력", description = "성공·실패 모두 최신순으로 반환합니다.")
    @PreAuthorize("@perm.has('SYSTEM_BACKUP','READ')")
    @GetMapping("/history")
    public ResponseEntity<ApiResponse<List<BackupHistoryResponse>>> history(
            @RequestParam(defaultValue = "20") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(backupService.history(limit)));
    }

    @Operation(summary = "백업 내보내기",
            description = "콘텐츠(리비전 포함)와 자산 메타데이터를 gzip JSON 파일로 내려받습니다. 자산 파일 본체는 포함되지 않습니다.")
    @PreAuthorize("@perm.has('SYSTEM_BACKUP','CREATE')")
    @PostMapping("/export")
    public ResponseEntity<byte[]> export(
            @RequestBody(required = false) BackupExportRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        BackupService.ExportedBackup exported = backupService.export(request, principal.userId());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(exported.fileName()).build().toString())
                .body(exported.bytes());
    }

    @Operation(summary = "복원 미리보기",
            description = "파일을 검증하고 생성·갱신·건너뜀·충돌 계획을 보여줍니다. DB는 바꾸지 않습니다.")
    @PreAuthorize("@perm.has('SYSTEM_BACKUP','UPDATE')")
    @PostMapping(value = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<BackupPreviewResponse>> preview(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "mode", required = false) String mode,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(backupService.preview(file, mode, principal.userId())));
    }

    @Operation(summary = "복원 실행",
            description = "검증 후 한 트랜잭션으로 적용합니다. 실패하면 전체가 롤백되고 충돌 항목만 건너뜁니다.")
    @PreAuthorize("@perm.has('SYSTEM_BACKUP','UPDATE')")
    @PostMapping(value = "/restore", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<BackupRestoreResponse>> restore(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "mode", required = false) String mode,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                backupService.restore(file, mode, principal.userId()), "복원이 완료되었습니다."));
    }
}
