package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.response.ContentRevisionDiffResponse;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.config.RedisCacheConfig;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.dto.row.ContentRevisionRow;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @Transactional(readOnly = true)
    public SearchResult<ContentRevisionResponse> listRevisions(Long contentId, int page, int size) {
        queryService.findById(contentId);
        int normalizedPage = CommonUtil.normalizePage(page);
        int normalizedSize = CommonUtil.normalizePageSize(size, MAX_PAGE_SIZE, 20);
        List<ContentRevisionResponse> items = ContentRevisionResponse.fromList(
                contentMapper.selectRevisionsByContentId(contentId, normalizedPage * normalizedSize, normalizedSize));
        long total = contentMapper.countRevisionsByContentId(contentId);
        return SearchResult.of(total, normalizedPage, normalizedSize, items != null ? items : List.of());
    }

    @Transactional(readOnly = true)
    public ContentRevisionResponse getRevision(Long contentId, Long revisionId) {
        return ContentRevisionResponse.from(requireRevision(contentId, revisionId));
    }

    @Transactional(readOnly = true)
    public ContentRevisionDiffResponse diffRevisions(Long contentId, Long fromRevisionId, Long toRevisionId) {
        ContentRevisionRow from = requireRevision(contentId, fromRevisionId);
        ContentRevisionRow to = requireRevision(contentId, toRevisionId);
        return new ContentRevisionDiffResponse(
                contentId, ContentRevisionResponse.from(from), ContentRevisionResponse.from(to));
    }

    /**
     * 과거 리비전을 새 작업 리비전으로 복원한다. 승인 대기·예약 중인 작업본이 있으면
     * 그 흐름을 끊지 않도록 먼저 반려·예약 취소를 요구한다.
     */
    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#contentId")
    public ContentResponse restoreRevision(Long contentId, Long revisionId, String actorUserId) {
        ContentResponse existing = queryService.findById(contentId);
        ContentRevisionRow source = requireRevision(contentId, revisionId);
        ContentRevisionRow active = contentMapper.selectActiveRevisionByContentId(contentId);
        if (active != null && (ContentSupport.WORKFLOW_PENDING.equals(active.workflowStatus())
                || ContentSupport.WORKFLOW_SCHEDULED.equals(active.workflowStatus()))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "승인 대기 또는 예약 발행 중인 작업본이 있어 복원할 수 없습니다. 먼저 반려하거나 예약을 취소하세요.");
        }
        String workflow = ContentSupport.SERVICE_PUBLISHED.equals(existing.serviceStatus())
                ? ContentSupport.WORKFLOW_EDITING : ContentSupport.WORKFLOW_DRAFT;
        Integer maxVersion = contentMapper.selectMaxRevisionVersion(contentId);
        Map<String, Object> metadata = source.metadata() != null ? new HashMap<>(source.metadata()) : new HashMap<>();
        ContentRevisionRow restored = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                contentId,
                source.title(),
                source.slug(),
                metadata,
                source.contentTypeId(),
                workflow,
                (maxVersion != null ? maxVersion : 0) + 1,
                null,
                actorUserId,
                source.expiresAt()));
        contentMapper.setActiveRevisionId(contentId, restored.id());
        contentMapper.insertApprovalLog(contentId, restored.id(), "RESTORE",
                source.workflowStatus(), workflow, "fromRevisionId=" + source.id(), actorUserId);
        return queryService.findById(contentId);
    }

    private ContentRevisionRow requireRevision(Long contentId, Long revisionId) {
        queryService.findById(contentId);
        ContentRevisionRow revision = contentMapper.selectRevisionByContentAndId(contentId, revisionId);
        if (revision == null) {
            throw new BusinessException(ErrorCode.CONTENT_REVISION_NOT_FOUND);
        }
        return revision;
    }
}
