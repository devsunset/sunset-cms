package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.dto.response.ContentRevisionDiffResponse;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionResponse;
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
import com.sunset.cms.author.content.content.service.support.ContentSupport;

/**
 * 콘텐츠 리비전 이력 조회·비교·복원.
 *
 * <p>복원은 과거 스냅샷을 덮어쓰지 않고 새 작업 리비전으로 복사한다. 따라서 복원 자체도
 * 이력에 남고, 발행하려면 평소와 같은 상신·승인·발행 경로를 거친다.</p>
 */
@Service
@RequiredArgsConstructor
public class ContentRevisionService {

    private static final int MAX_PAGE_SIZE = 250;

    private final ContentMapper contentMapper;
    private final ContentQueryService queryService;
    private final ContentLockService contentLockService;

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentRevisionResponse> listRevisions(Long contentId, int page, int size) {
        queryService.findById(contentId);
        int normalizedPage = CommonUtil.normalizePage(page);
        int normalizedSize = CommonUtil.normalizePageSize(size, MAX_PAGE_SIZE, 20);
        List<ContentRevisionResponse> items = ContentRevisionResponse.fromList(
                contentMapper.selectRevisionsByContentId(contentId, normalizedPage * normalizedSize, normalizedSize));
        long total = contentMapper.countRevisionsByContentId(contentId);
        return SearchResultResponse.of(total, normalizedPage, normalizedSize, items != null ? items : List.of());
    }

    @Transactional(readOnly = true)
    public ContentRevisionResponse getRevision(Long contentId, Long revisionId) {
        return ContentRevisionResponse.from(requireRevision(contentId, revisionId));
    }

    @Transactional(readOnly = true)
    public ContentRevisionDiffResponse diffRevisions(Long contentId, Long fromRevisionId, Long toRevisionId) {
        ContentRevisionInternalResponse from = requireRevision(contentId, fromRevisionId);
        ContentRevisionInternalResponse to = requireRevision(contentId, toRevisionId);
        return new ContentRevisionDiffResponse(
                contentId, ContentRevisionResponse.from(from), ContentRevisionResponse.from(to));
    }

    /**
     * 과거 리비전을 새 작업 리비전으로 복원한다. 승인 대기·예약 중인 작업본이 있으면
     * 그 흐름을 끊지 않도록 먼저 반려·예약 취소를 요구한다.
     */
    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#contentId")
    public ContentResponse restoreRevision(Long contentId, Long revisionId, String actorUserId) {
        return restoreRevision(contentId, revisionId, actorUserId, null);
    }

    /**
     * 잠금 토큰을 함께 받는 복원. 편집 화면(잠금 보유)에서 호출하면 토큰 일치를 요구하고,
     * 토큰이 없으면 다른 사용자 잠금만 거부한다.
     */
    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#contentId")
    public ContentResponse restoreRevision(Long contentId, Long revisionId, String actorUserId, String lockToken) {
        ContentResponse existing = queryService.findById(contentId);
        if (lockToken != null && !lockToken.isBlank()) {
            contentLockService.assertSaveAllowed(contentId, actorUserId, lockToken);
        } else {
            contentLockService.assertNotLockedByOther(contentId, actorUserId);
        }
        ContentRevisionInternalResponse source = requireRevision(contentId, revisionId);
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(contentId);
        if (active != null && (ContentSupport.WORKFLOW_PENDING.equals(active.workflowStatus())
                || ContentSupport.WORKFLOW_SCHEDULED.equals(active.workflowStatus()))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "승인 대기 또는 예약 발행 중인 작업본이 있어 복원할 수 없습니다. 먼저 반려하거나 예약을 취소하세요.");
        }
        // 복원 슬러그가 다른 콘텐츠에 점유됐으면 발행 시점에야 실패하므로 복원 시점에 거부한다.
        if (source.slug() != null && !source.slug().isBlank()
                && contentMapper.countBySlugAndSiteNodeExcludingId(
                        source.slug(), existing.siteNodeId(), contentId) > 0) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE,
                    "복원하려는 슬러그를 다른 콘텐츠가 사용 중입니다. 슬러그를 먼저 정리하세요.");
        }
        String workflow = ContentSupport.SERVICE_PUBLISHED.equals(existing.serviceStatus())
                ? ContentSupport.WORKFLOW_EDITING : ContentSupport.WORKFLOW_DRAFT;
        Integer maxVersion = contentMapper.selectMaxRevisionVersion(contentId);
        Map<String, Object> metadata = source.metadata() != null ? new HashMap<>(source.metadata()) : new HashMap<>();
        // 과거 만료 시각을 그대로 복사하면 발행 즉시 만료되므로 해제하고 복원한다.
        LocalDateTime restoredExpiresAt = source.expiresAt() != null
                && source.expiresAt().isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC)) ? source.expiresAt() : null;
        // 삭제·비활성 콘텐츠 유형은 복사하지 않는다.
        Long restoredContentTypeId = source.contentTypeId();
        if (restoredContentTypeId != null
                && !"ACTIVE".equals(contentMapper.selectContentTypeStatus(restoredContentTypeId))) {
            restoredContentTypeId = null;
            metadata.remove(ContentSupport.METADATA_KEY_CONTENT_TYPE_ID);
        }
        ContentRevisionInternalResponse restored;
        try {
            restored = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                    contentId,
                    source.title(),
                    source.slug(),
                    metadata,
                    restoredContentTypeId,
                    workflow,
                    (maxVersion != null ? maxVersion : 0) + 1,
                    null,
                    actorUserId,
                    restoredExpiresAt));
        } catch (DuplicateKeyException e) {
            // (content_id, version) 유일 제약: 동시 복원·생성 경합은 재시도를 안내한다.
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "다른 작업과 겹쳐 리비전 번호가 충돌했습니다. 다시 시도하세요.", e);
        }
        // 기존 활성 작업본을 고아로 만들지 않고 대체(SUPERSEDED) 상태와 로그를 남긴다.
        if (active != null && !active.id().equals(restored.id())) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(
                    active.id(), ContentSupport.WORKFLOW_SUPERSEDED, null, actorUserId));
            contentMapper.insertApprovalLog(contentId, active.id(), "SUPERSEDE",
                    active.workflowStatus(), ContentSupport.WORKFLOW_SUPERSEDED,
                    "REVISION_RESTORE", actorUserId);
        }
        contentMapper.setActiveRevisionId(contentId, restored.id());
        contentMapper.insertApprovalLog(contentId, restored.id(), "RESTORE",
                source.workflowStatus(), workflow, "fromRevisionId=" + source.id(), actorUserId);
        return queryService.findById(contentId);
    }

    private ContentRevisionInternalResponse requireRevision(Long contentId, Long revisionId) {
        queryService.findById(contentId);
        ContentRevisionInternalResponse revision = contentMapper.selectRevisionByContentAndId(contentId, revisionId);
        if (revision == null) {
            throw new BusinessException(ErrorCode.CONTENT_REVISION_NOT_FOUND);
        }
        return revision;
    }
}
