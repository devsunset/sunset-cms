package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;
import com.sunset.cms.author.content.content.service.support.ContentSupport;

/**
 * 콘텐츠 휴지통(소프트 삭제·복원·영구 삭제).
 *
 * <p>삭제는 즉시 공개 조회·목록·검색에서 제외되지만 행은 남는다. 복원 시 슬러그가
 * 다른 콘텐츠에 점유됐으면 충돌로 거부한다. 영구 삭제는 휴지통 행만 가능하며,
 * 보존 기간이 지난 휴지통 행은 worker가 주기적으로 영구 삭제한다.</p>
 */
@Service
@RequiredArgsConstructor
public class ContentTrashService {

    private static final int MAX_PAGE_SIZE = 250;

    private final ContentMapper contentMapper;
    private final AuthorContentDeployEventMapper contentDeployEventMapper;
    private final ContentQueryService queryService;
    private final ContentSlugCacheSupport slugCacheSupport;
    private final ContentLockService contentLockService;

    /** 휴지통으로 이동한다. 승인 대기·예약 작업본은 함께 취소해 복원 후 자동 발행되는 일을 막는다. */
    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public void deleteToTrash(Long id, String actorUserId) {
        ContentResponse content = queryService.findById(id);
        // 다른 사용자가 편집 중인 콘텐츠를 휴지통으로 보내지 않는다.
        contentLockService.assertNotLockedByOther(id, actorUserId);
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(id);
        if (active != null && (ContentSupport.WORKFLOW_PENDING.equals(active.workflowStatus())
                || ContentSupport.WORKFLOW_SCHEDULED.equals(active.workflowStatus()))) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(
                    active.id(), ContentSupport.WORKFLOW_CANCELLED, null, actorUserId));
            contentMapper.insertApprovalLog(id, active.id(), "CANCEL",
                    active.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED, "TRASH", actorUserId);
            contentMapper.setActiveRevisionId(id, null);
        }
        int updated = contentMapper.updateSoftDelete(id, actorUserId);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        contentMapper.insertApprovalLog(id, active != null ? active.id() : null, "TRASH",
                content.serviceStatus(), content.serviceStatus(), null, actorUserId);
        slugCacheSupport.evictPublishCacheBySlug(content.slug());
        insertDeployEvent(id, content, "CONTENT_DELETED");
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> listTrash(int page, int size, String q) {
        int normalizedPage = CommonUtil.normalizePage(page);
        int normalizedSize = CommonUtil.normalizePageSize(size, MAX_PAGE_SIZE, 20);
        String keyword = CommonUtil.blankToNull(q);
        List<ContentResponse> items = ContentResponse.fromList(
                contentMapper.selectTrash(normalizedPage * normalizedSize, normalizedSize, keyword));
        long total = contentMapper.countTrash(keyword);
        return SearchResultResponse.of(total, normalizedPage, normalizedSize, items != null ? items : List.of());
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse restoreFromTrash(Long id, String actorUserId) {
        ContentResponse trashed = ContentResponse.from(contentMapper.selectTrashedById(id));
        if (trashed == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, "휴지통에서 콘텐츠를 찾을 수 없습니다.");
        }
        // 충돌 검사는 작업본 슬러그가 아니라 라이브 마스터 슬러그 기준이다.
        // 작업본 슬러그만 충돌하는 경우까지 복원을 막으면 안 된다.
        String masterSlug = contentMapper.selectMasterSlug(id);
        if (masterSlug != null && !masterSlug.isBlank()
                && contentMapper.countBySlugAndSiteNodeExcludingId(masterSlug, trashed.siteNodeId(), id) > 0) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE,
                    "같은 슬러그를 사용하는 콘텐츠가 있어 복원할 수 없습니다. 슬러그를 먼저 정리하세요.");
        }
        int updated;
        try {
            updated = contentMapper.updateRestoreFromTrash(id);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE, e);
        }
        if (updated == 0) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, "휴지통에서 콘텐츠를 찾을 수 없습니다.");
        }
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(id);
        // 만료 시각이 지난 발행 콘텐츠를 PUBLISHED로 되살리면 관리자 상태와 공개 상태가
        // 어긋난다(공개 조회 제외·worker 아카이브 대기). 복원 시점에 ARCHIVED로 맞춘다.
        LocalDateTime masterExpiresAt = contentMapper.selectMasterExpiresAt(id);
        boolean expiredPublished = ContentSupport.SERVICE_PUBLISHED.equals(trashed.serviceStatus())
                && masterExpiresAt != null && !masterExpiresAt.isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC));
        String restoredStatus = expiredPublished
                ? ContentSupport.SERVICE_ARCHIVED : trashed.serviceStatus();
        if (expiredPublished) {
            contentMapper.updateMasterServiceStatus(id, ContentSupport.SERVICE_ARCHIVED);
        }
        contentMapper.insertApprovalLog(id, active != null ? active.id() : null, "RESTORE_TRASH",
                trashed.serviceStatus(), restoredStatus,
                expiredPublished ? "EXPIRED_ARCHIVED" : null, actorUserId);
        slugCacheSupport.evictPublishCacheBySlug(masterSlug != null ? masterSlug : trashed.slug());
        if (ContentSupport.SERVICE_PUBLISHED.equals(restoredStatus)) {
            // 발행 상태로 복원되면 검색 색인·캐시를 다시 채운다.
            insertDeployEvent(id, trashed, ContentSupport.CONTENT_DEPLOY_EVENT_PUBLISHED);
        }
        return queryService.findById(id);
    }

    /** 영구 삭제. 휴지통에 있는 콘텐츠만 삭제되며 되돌릴 수 없다. */
    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public void purge(Long id) {
        ContentResponse trashed = ContentResponse.from(contentMapper.selectTrashedById(id));
        if (trashed == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, "휴지통에서 콘텐츠를 찾을 수 없습니다.");
        }
        slugCacheSupport.evictPublishCacheBySlug(trashed.slug());
        insertDeployEvent(id, trashed, "CONTENT_DELETED");
        contentMapper.delete(id);
    }

    private void insertDeployEvent(Long id, ContentResponse content, String eventType) {
        Map<String, Object> payload = new HashMap<>();
        payload.put(ContentSupport.PAYLOAD_KEY_CONTENT_ID, id);
        payload.put("title", content.title());
        payload.put("slug", content.slug());
        contentDeployEventMapper.insert(ContentSupport.CONTENT_DEPLOY_SUBJECT_TYPE, id, eventType, payload);
    }
}
