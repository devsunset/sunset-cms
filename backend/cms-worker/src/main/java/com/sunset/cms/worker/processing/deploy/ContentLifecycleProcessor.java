package com.sunset.cms.worker.processing.deploy;

import com.sunset.cms.common.dto.response.ContentInternalResponse;
import com.sunset.cms.worker.processing.deploy.mapper.ContentDeployMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 콘텐츠 생명주기 정리: 만료 발행 콘텐츠 자동 아카이브와 휴지통 보존 기간 경과 영구 삭제.
 *
 * <p>공개 조회는 만료·휴지통 시점에 이미 제외되므로, 이 단계는 서비스 상태와
 * 검색 색인·캐시 후처리 이벤트를 정리하는 역할이다.</p>
 */
@Service
@Slf4j
public class ContentLifecycleProcessor {

    private static final String EVENT_CONTENT_ARCHIVED = "CONTENT_ARCHIVED";
    private static final String SERVICE_PUBLISHED = "PUBLISHED";
    private static final String SERVICE_ARCHIVED = "ARCHIVED";
    private static final String CONTENT_DEPLOY_SUBJECT_TYPE = "CONTENT";

    @Value("${cms.worker.daemon.content-deploy.due-revision-chunk-size:50}")
    private int maxExpiredPerRun;

    @Value("${cms.worker.daemon.content-deploy.batch-size:50}")
    private int maxTrashPurgePerRun;

    /** 휴지통 보존 일수. 0 이하면 자동 영구 삭제를 하지 않는다(수동 영구 삭제만). */
    @Value("${cms.content.trash.retention-days:30}")
    private int trashRetentionDays;

    private final ContentDeployMapper contentDeployMapper;
    private final ContentLifecycleProcessor self;

    public ContentLifecycleProcessor(
            ContentDeployMapper contentDeployMapper,
            @Lazy ContentLifecycleProcessor self) {
        this.contentDeployMapper = contentDeployMapper;
        this.self = self;
    }

    /** 만료 시각이 지난 발행 콘텐츠를 ARCHIVED로 전환하고 후처리 이벤트를 적재한다. */
    public void archiveExpiredContents() {
        List<Long> expiredIds = contentDeployMapper.selectExpiredPublishedContentIds(maxExpiredPerRun);
        List<Long> safeIds = expiredIds != null ? expiredIds : List.of();
        for (Long contentId : safeIds) {
            if (contentId == null || contentId <= 0) {
                continue;
            }
            try {
                self.archiveOneExpiredContent(contentId);
            } catch (RuntimeException e) {
                log.warn("[CONTENT-DEPLOY] Expired archive failure (contentId={}): {}", contentId, e.getMessage());
            }
        }
    }

    @Transactional
    public void archiveOneExpiredContent(Long contentId) {
        ContentInternalResponse before = contentDeployMapper.selectById(contentId);
        int updated = contentDeployMapper.updateArchiveExpiredContent(contentId);
        if (updated == 0) {
            return;
        }
        contentDeployMapper.insertApprovalLog(contentId, null, "EXPIRE",
                SERVICE_PUBLISHED, SERVICE_ARCHIVED, null, null);
        Map<String, Object> payload = new HashMap<>();
        payload.put("contentId", contentId);
        payload.put("slug", before != null ? before.slug() : null);
        payload.put("status", SERVICE_ARCHIVED);
        contentDeployMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, contentId, EVENT_CONTENT_ARCHIVED, payload);
        log.info("[CONTENT-DEPLOY] Expired content archived: contentId={}", contentId);
    }

    /** 보존 기간이 지난 휴지통 콘텐츠를 영구 삭제한다(설정 0 이하이면 비활성). */
    public void purgeExpiredTrash() {
        if (trashRetentionDays <= 0) {
            return;
        }
        try {
            int deleted = contentDeployMapper.deleteExpiredTrash(trashRetentionDays, maxTrashPurgePerRun);
            if (deleted > 0) {
                log.info("[CONTENT-DEPLOY] Expired trash purged: count={} retentionDays={}",
                        deleted, trashRetentionDays);
            }
        } catch (RuntimeException e) {
            log.warn("[CONTENT-DEPLOY] Expired trash purge failure: {}", e.getMessage());
        }
    }
}
