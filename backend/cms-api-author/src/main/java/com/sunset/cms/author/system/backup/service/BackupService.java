package com.sunset.cms.author.system.backup.service.support;

import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;
import com.sunset.cms.author.system.backup.dto.request.BackupExportRequest;
import com.sunset.cms.author.system.backup.dto.request.BackupHistoryInsertInternalRequest;
import com.sunset.cms.author.system.backup.dto.response.BackupHistoryResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupPreviewResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRestoreResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupRevisionInternalResponse;
import com.sunset.cms.author.system.backup.dto.response.BackupSummaryResponse;
import com.sunset.cms.author.system.backup.mapper.BackupMapper;
import com.sunset.cms.author.system.backup.service.BackupSnapshotService.Snapshot;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.BuiltBackup;
import com.sunset.cms.author.system.backup.service.support.BackupArchiveSupport.ParsedBackup;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Mode;
import com.sunset.cms.author.system.backup.service.support.BackupRestorePlanner.Plan;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import com.sunset.cms.author.system.backup.service.support.BackupRestoreExecutor;

/**
 * 백업·복원 오케스트레이션.
 *
 * <p>내보내기는 한 시점 스냅샷을 gzip JSON 파일로 만들고, 복원은 검증·미리보기 뒤
 * 한 트랜잭션으로 적용한다. 실행 이력은 성공·실패 모두 남기며, 실패 이력은
 * 복원 트랜잭션 롤백 뒤 별도로 기록한다.</p>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BackupService {

    /** 업로드 상한. multipart 설정(10MB)과 맞춘다. */
    public static final long MAX_UPLOAD_BYTES = 10L * 1024 * 1024;
    private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final int MAX_REPORTED_CONFLICTS = 50;

    private final BackupMapper backupMapper;
    private final BackupSnapshotService snapshotService;
    private final BackupRestoreExecutor restoreExecutor;
    private final BackupArchiveSupport archiveSupport;
    private final BackupRestorePlanner planner;
    private final ContentSlugCacheSupport slugCacheSupport;
    private final CacheManager cacheManager;

    /** 내보낸 파일 바이트와 다운로드 파일명. */
    public record ExportedBackup(byte[] bytes, String fileName) {
    }

    public BackupSummaryResponse summary() {
        return snapshotService.summary();
    }

    public List<BackupHistoryResponse> history(int limit) {
        return snapshotService.history(limit);
    }

    public ExportedBackup export(BackupExportRequest request, String actorUserId) {
        BackupExportRequest options = request != null ? request : new BackupExportRequest(null, null);
        Snapshot snapshot = snapshotService.snapshot(options.trashedIncluded(), options.assetsIncluded());
        Map<Long, List<BackupRevisionInternalResponse>> revisionsByContent = snapshot.revisions().stream()
                .collect(Collectors.groupingBy(BackupRevisionInternalResponse::contentId));
        ArrayNode contents = archiveSupport.objectMapper().createArrayNode();
        snapshot.contents().forEach(content -> {
            ObjectNode node = archiveSupport.objectMapper().valueToTree(content);
            ArrayNode revisions = node.putArray("revisions");
            revisionsByContent.getOrDefault(content.id(), List.of())
                    .forEach(revision -> revisions.add(archiveSupport.objectMapper().valueToTree(revision)));
            contents.add(node);
        });
        ArrayNode assets = archiveSupport.objectMapper().createArrayNode();
        snapshot.assets().forEach(asset -> assets.add(archiveSupport.objectMapper().valueToTree(asset)));

        BuiltBackup built = archiveSupport.build(
                contents, assets, actorUserId, options.assetsIncluded(), options.trashedIncluded());
        String fileName = "sunset-cms-backup-" + LocalDateTime.now().format(FILE_TIME) + ".json.gz";
        recordHistory(new BackupHistoryInsertInternalRequest(
                "EXPORT", fileName, built.contentCount(), built.assetCount(),
                built.checksumSha256(), true,
                "콘텐츠 " + built.contentCount() + "건, 리비전 " + built.revisionCount()
                        + "건, 자산 메타데이터 " + built.assetCount() + "건",
                actorUserId));
        return new ExportedBackup(built.bytes(), fileName);
    }

    /** 복원 미리보기. 파일을 검증하고 적용 계획을 보여주며 DB는 바꾸지 않는다. */
    public BackupPreviewResponse preview(MultipartFile file, String mode, String actorUserId) {
        ParsedBackup parsed = parseUpload(file);
        Plan plan = planner.plan(parsed, snapshotService.existence(), Mode.from(mode), actorUserId);
        return new BackupPreviewResponse(
                parsed.fileName(),
                parsed.exportedAt(),
                parsed.exportedBy(),
                parsed.formatVersion(),
                parsed.checksumValid(),
                parsed.contents().size(),
                parsed.revisionCount(),
                parsed.assets().size(),
                parsed.valid(),
                plan.counts(),
                capConflicts(plan),
                plan.warnings(),
                parsed.errors());
    }

    /**
     * 복원 실행. 검증 오류가 있으면 아무것도 적용하지 않고, 적용 중 실패하면
     * 트랜잭션 전체가 롤백된다. 충돌 항목만 건너뛰고 나머지를 적용한다.
     */
    public BackupRestoreResponse restore(MultipartFile file, String mode, String actorUserId) {
        ParsedBackup parsed = parseUpload(file);
        if (!parsed.valid()) {
            String message = "백업 파일 검증에 실패했습니다: " + String.join(" / ", parsed.errors());
            recordHistory(new BackupHistoryInsertInternalRequest(
                    "RESTORE", parsed.fileName(), parsed.contents().size(), parsed.assets().size(),
                    parsed.checksumSha256(), false, truncate(message), actorUserId));
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID, message);
        }
        try {
            BackupRestoreExecutor.Applied applied = restoreExecutor.apply(parsed, Mode.from(mode), actorUserId);
            evictCaches(applied.publishedSlugs());
            Plan plan = applied.plan();
            recordHistory(new BackupHistoryInsertInternalRequest(
                    "RESTORE", parsed.fileName(), parsed.contents().size(), parsed.assets().size(),
                    parsed.checksumSha256(), true,
                    "콘텐츠 생성 " + plan.counts().contentCreate() + "건, 갱신 " + plan.counts().contentUpdate()
                            + "건, 자산 생성 " + plan.counts().assetCreate() + "건, 갱신 "
                            + plan.counts().assetUpdate() + "건, 충돌 건너뜀 "
                            + (plan.counts().contentConflict() + plan.counts().assetConflict()) + "건",
                    actorUserId));
            return new BackupRestoreResponse(
                    parsed.fileName(), plan.counts(), capConflicts(plan), plan.warnings());
        } catch (RuntimeException e) {
            recordHistory(new BackupHistoryInsertInternalRequest(
                    "RESTORE", parsed.fileName(), parsed.contents().size(), parsed.assets().size(),
                    parsed.checksumSha256(), false,
                    truncate("복원 실패로 전체를 되돌렸습니다: " + e.getMessage()), actorUserId));
            throw e;
        }
    }

    private ParsedBackup parseUpload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID, "복원할 백업 파일을 선택하세요.");
        }
        if (file.getSize() > MAX_UPLOAD_BYTES) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID,
                    "백업 파일이 너무 큽니다. 10MB 이하 파일만 복원할 수 있습니다.");
        }
        try {
            String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "backup.json.gz";
            return archiveSupport.parse(file.getBytes(), fileName);
        } catch (java.io.IOException e) {
            throw new BusinessException(ErrorCode.BACKUP_FILE_INVALID, "백업 파일을 읽지 못했습니다.", e);
        }
    }

    private void evictCaches(List<String> publishedSlugs) {
        try {
            Cache cache = cacheManager.getCache(RedisCacheConfiguration.CACHE_CONTENT);
            if (cache != null) {
                cache.clear();
            }
            publishedSlugs.forEach(slugCacheSupport::evictPublishCacheBySlug);
        } catch (RuntimeException e) {
            // 캐시 무효화 실패가 복원 성공을 뒤집지는 않는다. 만료로 자연히 갱신된다.
            log.warn("복원 후 캐시 무효화에 실패했습니다.", e);
        }
    }

    private void recordHistory(BackupHistoryInsertInternalRequest request) {
        try {
            backupMapper.insertHistory(request);
        } catch (RuntimeException e) {
            log.warn("백업 이력을 기록하지 못했습니다. action={}", request.action(), e);
        }
    }

    private List<com.sunset.cms.author.system.backup.dto.response.BackupIssueResponse> capConflicts(Plan plan) {
        if (plan.conflicts().size() <= MAX_REPORTED_CONFLICTS) {
            return plan.conflicts();
        }
        return new ArrayList<>(plan.conflicts().subList(0, MAX_REPORTED_CONFLICTS));
    }

    private static String truncate(String message) {
        if (message == null) {
            return null;
        }
        return message.length() <= 1000 ? message : message.substring(0, 1000);
    }
}
