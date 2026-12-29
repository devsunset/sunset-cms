package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.row.ContentRevisionRow;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;

/**
 * 콘텐츠 리비전 워크플로 전이(상신·반려·승인 병합·상태 요청).
 */
@Service
@RequiredArgsConstructor
public class ContentWorkflowService {

    private final ContentMapper contentMapper;
    private final AuthorContentDeployEventMapper contentDeployEventMapper;
    private final CacheManager cacheManager;
    private final ContentSlugCacheSupport slugCacheSupport;

    public void applyStatusRequest(Long contentId, Long revisionId, String requestStatus, String actorUserId) {
        switch (requestStatus) {
            case ContentSupport.WORKFLOW_DRAFT, ContentSupport.WORKFLOW_EDITING -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                if (requestStatus.equals(cur.workflowStatus())) {
                    break;
                }
                contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, requestStatus, null, actorUserId));
                contentMapper.insertApprovalLog(contentId, revisionId, "UPDATE_STATUS", cur.workflowStatus(), requestStatus, null, actorUserId);
            }
            case ContentSupport.WORKFLOW_PENDING -> submitRevision(contentId, revisionId, actorUserId);
            case ContentSupport.WORKFLOW_REJECTED -> rejectRevision(contentId, revisionId, actorUserId, "AUTHOR_REJECT");
            case ContentSupport.WORKFLOW_CANCELLED -> cancelRevision(contentId, revisionId, actorUserId, "AUTHOR_CANCEL");
            case ContentSupport.WORKFLOW_SCHEDULED -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                contentMapper.updateRevisionWorkflow(
                        new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_SCHEDULED, LocalDateTime.now().plusMinutes(10), actorUserId));
                contentMapper.insertApprovalLog(contentId, revisionId, "SCHEDULE", cur.workflowStatus(), ContentSupport.WORKFLOW_SCHEDULED, null, actorUserId);
            }
            case ContentSupport.SERVICE_PUBLISHED -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                ContentSupport.assertSlugPresent(cur.slug());
                mergeRevisionToMaster(contentId, revisionId, actorUserId, ContentSupport.SERVICE_PUBLISHED, ContentSupport.CONTENT_DEPLOY_EVENT_PUBLISHED);
            }
            case ContentSupport.SERVICE_ARCHIVED -> contentMapper.updateMasterServiceStatus(contentId, ContentSupport.SERVICE_ARCHIVED);
            default -> throw new BusinessException(ErrorCode.INVALID_CONTENT_STATUS, "허용되지 않은 상태 요청입니다: " + requestStatus);
        }
    }

    public void submitRevision(Long contentId, Long revisionId, String actorUserId) {
        ContentRevisionRow pending = contentMapper.selectLatestPendingRevision(contentId);
        if (pending != null && !pending.id().equals(revisionId)) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(pending.id(), ContentSupport.WORKFLOW_SUPERSEDED, null, actorUserId));
            contentMapper.insertApprovalLog(contentId, pending.id(), "SUPERSEDE", pending.workflowStatus(), ContentSupport.WORKFLOW_SUPERSEDED, "LATEST_SUBMIT_WINS", actorUserId);
        }
        ContentRevisionRow cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_PENDING);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_PENDING, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "SUBMIT", cur.workflowStatus(), ContentSupport.WORKFLOW_PENDING, null, actorUserId);
        contentMapper.setActiveRevisionId(contentId, revisionId);
    }

    public void rejectRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionRow cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_REJECTED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_REJECTED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "REJECT", cur.workflowStatus(), ContentSupport.WORKFLOW_REJECTED, comment, actorUserId);
    }

    private void cancelRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionRow cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_CANCELLED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "CANCEL", cur.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED, comment, actorUserId);
    }

    public void mergeRevisionToMaster(
            Long contentId, Long revisionId, String actorUserId, String serviceStatus, String deployEventType) {
        ContentRevisionRow revision = mustFindRevision(revisionId);
        // 승인된 revision 스냅샷을 master로 머지(제목/슬러그/메타데이터 일괄 반영)
        contentMapper.updateMasterFromRevision(
                contentId,
                revision.title(),
                revision.slug(),
                revision.metadata(),
                revision.contentTypeId(),
                serviceStatus
        );
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_MERGED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "APPROVE", revision.workflowStatus(), ContentSupport.WORKFLOW_MERGED, null, actorUserId);
        contentMapper.setActiveRevisionId(contentId, null);

        // publish/archived 이벤트를 발행 후처리 큐에 적재해 worker(검색/캐시 등)와 eventually consistent 보장
        Map<String, Object> payload = new HashMap<>();
        payload.put(ContentSupport.PAYLOAD_KEY_CONTENT_ID, contentId);
        payload.put("title", revision.title());
        payload.put("slug", revision.slug());
        payload.put("status", serviceStatus);
        contentDeployEventMapper.insert(ContentSupport.CONTENT_DEPLOY_SUBJECT_TYPE, contentId, deployEventType, payload);
        slugCacheSupport.evictPublishCacheBySlug(revision.slug());
    }

    public ContentRevisionRow ensureActiveRevision(ContentResponse existing, String actorUserId) {
        ContentRevisionRow active = contentMapper.selectActiveRevisionByContentId(existing.id());
        if (active != null) {
            return active;
        }
        String workflow = ContentSupport.SERVICE_PUBLISHED.equals(existing.serviceStatus()) ? ContentSupport.WORKFLOW_EDITING : ContentSupport.WORKFLOW_DRAFT;
        Map<String, Object> branchMeta = slugCacheSupport.revisionMetadataWithContentType(existing.metadata(), existing.contentTypeId());
        ContentRevisionRow created = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                existing.id(),
                existing.title(),
                existing.slug(),
                branchMeta,
                existing.contentTypeId(),
                workflow,
                existing.version() != null ? existing.version() + 1 : 1,
                null,
                actorUserId
        ));
        contentMapper.setActiveRevisionId(existing.id(), created.id());
        return created;
    }

    private ContentRevisionRow mustFindRevision(Long revisionId) {
        ContentRevisionRow revision = contentMapper.selectRevisionById(revisionId);
        if (revision == null) {
            throw new BusinessException(ErrorCode.CONTENT_REVISION_NOT_FOUND);
        }
        return revision;
    }
}
