package com.sunset.cms.worker.processing.deploy;

import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.worker.processing.deploy.mapper.ContentDeployMapper;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 리비전 발행 검증(슬러그·만료)과 마스터 반영을 담당한다.
 * 예약 발행과 결재 승인 발행이 같은 검증·반영 규칙을 공유한다.
 */
@Service
@RequiredArgsConstructor
public class ContentRevisionPublishSupport {

    private static final String WORKFLOW_MERGED = "MERGED";
    private static final String CONTENT_DEPLOY_SUBJECT_TYPE = "CONTENT";
    private static final String PAYLOAD_KEY_CONTENT_ID = "contentId";

    private final ContentDeployMapper contentDeployMapper;
    private final ContentDeployCacheSearchService cacheSearchService;

    /** 발행 대상 슬러그가 있고 형식이 유효하며 예약 경로가 아닌지 검증한다. */
    public void validateSlugForPublish(String slug) {
        String s = slug != null ? slug.trim() : null;
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_REQUIRED);
        }
        String normalized = ContentSlug.normalize(s);
        if (normalized == null || !ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
    }

    /** 만료 시각이 이미 지난 리비전은 발행할 수 없다. */
    public void assertNotExpired(ContentRevisionInternalResponse revision) {
        if (revision.expiresAt() != null
                && !revision.expiresAt().isAfter(java.time.LocalDateTime.now(java.time.ZoneOffset.UTC))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "만료 시각이 이미 지나 발행할 수 없습니다.");
        }
    }

    /** 리비전을 마스터에 반영하고 발행 후처리 이벤트를 적재한 뒤 슬러그 캐시를 비운다. */
    public void applyRevisionMergeToMaster(
            ContentRevisionInternalResponse revision,
            String actorUserId,
            String serviceStatus,
            String deployEventType) {
        Long contentId = revision.contentId();
        Long revisionId = revision.id();
        contentDeployMapper.updateMasterFromRevision(
                contentId,
                revision.title(),
                revision.slug(),
                revision.metadata(),
                revision.contentTypeId(),
                serviceStatus,
                revision.expiresAt());
        contentDeployMapper.updateRevisionWorkflow(revisionId, WORKFLOW_MERGED, null);
        contentDeployMapper.insertApprovalLog(contentId, revisionId, "APPROVE", revision.workflowStatus(), WORKFLOW_MERGED, null, actorUserId);
        contentDeployMapper.setActiveRevisionId(contentId, null);

        Map<String, Object> payload = new HashMap<>();
        payload.put(PAYLOAD_KEY_CONTENT_ID, contentId);
        payload.put("title", revision.title());
        payload.put("slug", revision.slug());
        payload.put("status", serviceStatus);
        contentDeployMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, contentId, deployEventType, payload);
        cacheSearchService.evictPublishCacheEntryForSlug(revision.slug());
    }
}
