package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;
import com.sunset.cms.author.content.content.service.support.ContentSupport;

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
    private final SelfApprovalGuard selfApprovalGuard;

    public void applyStatusRequest(Long contentId, Long revisionId, String requestStatus,
                                   LocalDateTime scheduledPublishAt, String actorUserId) {
        switch (requestStatus) {
            case ContentSupport.WORKFLOW_DRAFT, ContentSupport.WORKFLOW_EDITING -> {
                ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
                if (requestStatus.equals(cur.workflowStatus())) {
                    break;
                }
                contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, requestStatus, null, actorUserId));
                contentMapper.insertApprovalLog(contentId, revisionId, "UPDATE_STATUS", cur.workflowStatus(), requestStatus, null, actorUserId);
            }
            case ContentSupport.WORKFLOW_PENDING -> submitRevision(contentId, revisionId, actorUserId);
            case ContentSupport.WORKFLOW_REJECTED -> rejectRevision(contentId, revisionId, actorUserId, "AUTHOR_REJECT");
            case ContentSupport.WORKFLOW_CANCELLED -> cancelRevision(contentId, revisionId, actorUserId, "AUTHOR_CANCEL");
            case ContentSupport.WORKFLOW_SCHEDULED -> scheduleRevision(contentId, revisionId, scheduledPublishAt, actorUserId);
            case ContentSupport.SERVICE_PUBLISHED -> {
                ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
                ContentSupport.assertSlugPresent(cur.slug());
                assertNotSelfPublish(contentId, cur, actorUserId);
                assertExpiresAtInFuture(cur.expiresAt());
                mergeRevisionToMaster(contentId, revisionId, actorUserId, ContentSupport.SERVICE_PUBLISHED, ContentSupport.CONTENT_DEPLOY_EVENT_PUBLISHED);
            }
            case ContentSupport.SERVICE_ARCHIVED -> contentMapper.updateMasterServiceStatus(contentId, ContentSupport.SERVICE_ARCHIVED);
            default -> throw new BusinessException(ErrorCode.INVALID_CONTENT_STATUS, "허용되지 않은 상태 요청입니다: " + requestStatus);
        }
    }

    /**
     * 예약 발행 등록·변경. 시각은 호출자가 지정한 미래 시각이어야 하며(과거·미지정 거부),
     * 작성자·수정자·상신자 본인의 예약 우회 발행도 자기 승인으로 막는다.
     */
    public void scheduleRevision(Long contentId, Long revisionId, LocalDateTime scheduledPublishAt, String actorUserId) {
        if (scheduledPublishAt == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "예약 발행 시각을 지정하세요.");
        }
        if (!scheduledPublishAt.isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "예약 발행 시각은 현재보다 이후여야 합니다.");
        }
        ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
        ContentSupport.assertSlugPresent(cur.slug());
        String from = cur.workflowStatus();
        boolean schedulable = ContentSupport.WORKFLOW_DRAFT.equals(from)
                || ContentSupport.WORKFLOW_EDITING.equals(from)
                || ContentSupport.WORKFLOW_REJECTED.equals(from)
                || ContentSupport.WORKFLOW_PENDING.equals(from)
                || ContentSupport.WORKFLOW_SCHEDULED.equals(from);
        if (!schedulable) {
            throw new BusinessException(ErrorCode.CONTENT_WORKFLOW_TRANSITION_INVALID,
                    "예약 발행할 수 없는 상태입니다: " + from);
        }
        assertNotSelfPublish(contentId, cur, actorUserId);
        if (cur.expiresAt() != null && !cur.expiresAt().isAfter(scheduledPublishAt)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "만료 시각이 예약 발행 시각보다 이후여야 합니다.");
        }
        contentMapper.updateRevisionWorkflow(
                new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_SCHEDULED, scheduledPublishAt, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "SCHEDULE", from, ContentSupport.WORKFLOW_SCHEDULED,
                scheduledPublishAt.toString(), actorUserId);
        contentMapper.setActiveRevisionId(contentId, revisionId);
    }

    /** 예약 취소: SCHEDULED 리비전을 편집 가능 상태로 되돌리고 예약 시각을 지운다. */
    public void cancelSchedule(Long contentId, Long revisionId, String serviceStatus, String actorUserId) {
        ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
        if (!ContentSupport.WORKFLOW_SCHEDULED.equals(cur.workflowStatus())) {
            throw new BusinessException(ErrorCode.CONTENT_WORKFLOW_TRANSITION_INVALID, "예약 발행 상태가 아닙니다.");
        }
        String next = ContentSupport.SERVICE_PUBLISHED.equals(serviceStatus)
                ? ContentSupport.WORKFLOW_EDITING : ContentSupport.WORKFLOW_DRAFT;
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, next, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "SCHEDULE_CANCEL",
                ContentSupport.WORKFLOW_SCHEDULED, next, null, actorUserId);
    }

    /**
     * 승인 대기 리비전을 상신자 본인이 승인·직접 발행·예약으로 반영하는 것을 막는다.
     * 상신 이력이 없는 레거시 리비전은 판단 근거가 없어 통과시킨다(승인 경로에서는 작성자로 폴백한다).
     */
    public void assertNotSelfApprovalIfPending(ContentRevisionInternalResponse revision, String actorUserId) {
        if (revision == null || !ContentSupport.WORKFLOW_PENDING.equals(revision.workflowStatus())) {
            return;
        }
        String submitter = contentMapper.selectLatestSubmitActorByRevisionId(revision.id());
        selfApprovalGuard.assertNotSelfApproval(submitter, actorUserId);
    }

    /**
     * 직접 발행·예약 발행의 자기 승인 우회 차단.
     *
     * <p>상신하지 않은 DRAFT/EDITING/REJECTED 리비전도 작성자·최종 수정자·상신자 본인이
     * 그대로 발행·예약하면 승인 절차를 건너뛰는 자기 승인과 같다. 자기 승인 방지
     * 정책({@code cms.approval.prevent-self-approval}, 기본 ON)이 켜져 있으면
     * 상신자, 리비전 최종 수정자, 콘텐츠 원작성자 중 누구와도 행위자가 같으면 거부한다.
     * 단일 관리자 운영은 정책을 끄는 것으로 명시적으로 선택한다.</p>
     */
    public void assertNotSelfPublish(Long contentId, ContentRevisionInternalResponse revision, String actorUserId) {
        if (revision == null || !selfApprovalGuard.isPreventSelfApproval()) {
            return;
        }
        selfApprovalGuard.assertNotSelfApproval(
                contentMapper.selectLatestSubmitActorByRevisionId(revision.id()), actorUserId);
        selfApprovalGuard.assertNotSelfApproval(
                contentMapper.selectRevisionUpdatedBy(revision.id()), actorUserId);
        selfApprovalGuard.assertNotSelfApproval(
                contentMapper.selectContentAuthorId(contentId), actorUserId);
    }

    /** 만료 시각이 이미 지났으면 발행 반영을 거부한다(발행 즉시 사라지는 콘텐츠 방지). */
    public static void assertExpiresAtInFuture(LocalDateTime expiresAt) {
        if (expiresAt != null && !expiresAt.isAfter(LocalDateTime.now(java.time.ZoneOffset.UTC))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "만료 시각이 이미 지났습니다. 만료 시각을 미래로 바꾸거나 해제하세요.");
        }
    }

    public void submitRevision(Long contentId, Long revisionId, String actorUserId) {
        ContentRevisionInternalResponse pending = contentMapper.selectLatestPendingRevision(contentId);
        if (pending != null && !pending.id().equals(revisionId)) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(pending.id(), ContentSupport.WORKFLOW_SUPERSEDED, null, actorUserId));
            contentMapper.insertApprovalLog(contentId, pending.id(), "SUPERSEDE", pending.workflowStatus(), ContentSupport.WORKFLOW_SUPERSEDED, "LATEST_SUBMIT_WINS", actorUserId);
        }
        ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_PENDING);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_PENDING, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "SUBMIT", cur.workflowStatus(), ContentSupport.WORKFLOW_PENDING, null, actorUserId);
        contentMapper.setActiveRevisionId(contentId, revisionId);
    }

    public void rejectRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_REJECTED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_REJECTED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "REJECT", cur.workflowStatus(), ContentSupport.WORKFLOW_REJECTED, comment, actorUserId);
    }

    private void cancelRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionInternalResponse cur = mustFindRevision(revisionId);
        ContentSupport.assertWorkflowTransitionAllowed(cur.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, ContentSupport.WORKFLOW_CANCELLED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "CANCEL", cur.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED, comment, actorUserId);
    }

    public void mergeRevisionToMaster(
            Long contentId, Long revisionId, String actorUserId, String serviceStatus, String deployEventType) {
        ContentRevisionInternalResponse revision = mustFindRevision(revisionId);
        // 승인된 revision 스냅샷을 master로 머지(제목/슬러그/메타데이터 일괄 반영)
        contentMapper.updateMasterFromRevision(
                contentId,
                revision.title(),
                revision.slug(),
                revision.metadata(),
                revision.contentTypeId(),
                serviceStatus,
                revision.expiresAt()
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

    public ContentRevisionInternalResponse ensureActiveRevision(ContentResponse existing, String actorUserId) {
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(existing.id());
        if (active != null) {
            return active;
        }
        String workflow = ContentSupport.SERVICE_PUBLISHED.equals(existing.serviceStatus()) ? ContentSupport.WORKFLOW_EDITING : ContentSupport.WORKFLOW_DRAFT;
        Map<String, Object> branchMeta = slugCacheSupport.revisionMetadataWithContentType(existing.metadata(), existing.contentTypeId());
        ContentRevisionInternalResponse created = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                existing.id(),
                existing.title(),
                existing.slug(),
                branchMeta,
                existing.contentTypeId(),
                workflow,
                existing.version() != null ? existing.version() + 1 : 1,
                null,
                actorUserId,
                existing.expiresAt()
        ));
        contentMapper.setActiveRevisionId(existing.id(), created.id());
        return created;
    }

    private ContentRevisionInternalResponse mustFindRevision(Long revisionId) {
        ContentRevisionInternalResponse revision = contentMapper.selectRevisionById(revisionId);
        if (revision == null) {
            throw new BusinessException(ErrorCode.CONTENT_REVISION_NOT_FOUND);
        }
        return revision;
    }
}
