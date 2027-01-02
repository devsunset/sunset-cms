package com.sunset.cms.author.content.content.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.common.dto.response.ContentInternalResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.approval.ApprovalPolicyProperties;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import java.time.LocalDateTime;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.cache.CacheManager;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;

/** 예약 발행·리비전 복원·휴지통·자기 승인 우회 차단 단위 테스트. */
class ContentLifecycleAuthorTest {

    private ContentMapper contentMapper;
    private AuthorContentDeployEventMapper deployEventMapper;
    private ContentQueryService queryService;
    private ContentSlugCacheSupport slugCacheSupport;
    private ContentWorkflowService workflowService;
    private ContentRevisionService revisionService;
    private ContentTrashService trashService;

    @BeforeEach
    void setUp() {
        contentMapper = mock(ContentMapper.class);
        deployEventMapper = mock(AuthorContentDeployEventMapper.class);
        queryService = mock(ContentQueryService.class);
        slugCacheSupport = mock(ContentSlugCacheSupport.class);
        workflowService = new ContentWorkflowService(contentMapper, deployEventMapper,
                mock(CacheManager.class), slugCacheSupport,
                new SelfApprovalGuard(new ApprovalPolicyProperties()));
        revisionService = new ContentRevisionService(contentMapper, queryService, mock(ContentLockService.class));
        trashService = new ContentTrashService(contentMapper, deployEventMapper, queryService, slugCacheSupport, mock(ContentLockService.class));
    }

    private ContentRevisionInternalResponse revision(long id, String workflow, LocalDateTime expiresAt) {
        return new ContentRevisionInternalResponse(id, 5L, "제목", "hello", Map.of(), 3L, workflow, 2,
                null, null, null, expiresAt);
    }

    private ContentInternalResponse contentRow(String serviceStatus) {
        return new ContentInternalResponse(5L, "제목", "hello", Map.of(), serviceStatus, serviceStatus,
                "MERGED", "author1", null, 3L, 2, null, null, null, null, null, null, null,
                null, null, null);
    }

    @Test
    void scheduleRequiresFutureTime() {
        assertThatThrownBy(() -> workflowService.scheduleRevision(5L, 9L, null, "author1"))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> workflowService.scheduleRevision(
                5L, 9L, LocalDateTime.now(java.time.ZoneOffset.UTC).minusMinutes(1), "author1"))
                .isInstanceOf(BusinessException.class);
        verify(contentMapper, never()).updateRevisionWorkflow(any());
    }

    @Test
    void scheduleRegistersAndActivatesRevision() {
        LocalDateTime at = LocalDateTime.now(java.time.ZoneOffset.UTC).plusDays(1);
        when(contentMapper.selectRevisionById(9L)).thenReturn(revision(9L, "DRAFT", null));
        workflowService.scheduleRevision(5L, 9L, at, "author1");
        ArgumentCaptor<RevisionWorkflowUpdateRequest> captor =
                ArgumentCaptor.forClass(RevisionWorkflowUpdateRequest.class);
        verify(contentMapper).updateRevisionWorkflow(captor.capture());
        assertThat(captor.getValue().workflowStatus()).isEqualTo("SCHEDULED");
        assertThat(captor.getValue().scheduledPublishAt()).isEqualTo(at);
        verify(contentMapper).setActiveRevisionId(5L, 9L);
    }

    @Test
    void cancelScheduleReturnsToDraftAndClearsTime() {
        when(contentMapper.selectRevisionById(9L)).thenReturn(revision(9L, "SCHEDULED", null));
        workflowService.cancelSchedule(5L, 9L, "UNPUBLISHED", "author1");
        ArgumentCaptor<RevisionWorkflowUpdateRequest> captor =
                ArgumentCaptor.forClass(RevisionWorkflowUpdateRequest.class);
        verify(contentMapper).updateRevisionWorkflow(captor.capture());
        assertThat(captor.getValue().workflowStatus()).isEqualTo("DRAFT");
        assertThat(captor.getValue().scheduledPublishAt()).isNull();
    }

    @Test
    void submitterCannotScheduleOrPublishPendingRevision() {
        LocalDateTime at = LocalDateTime.now(java.time.ZoneOffset.UTC).plusDays(1);
        when(contentMapper.selectRevisionById(9L)).thenReturn(revision(9L, "PENDING_APPROVAL", null));
        when(contentMapper.selectLatestSubmitActorByRevisionId(9L)).thenReturn("author1");
        assertThatThrownBy(() -> workflowService.scheduleRevision(5L, 9L, at, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        assertThatThrownBy(() -> workflowService.applyStatusRequest(5L, 9L, "PUBLISHED", null, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        // 다른 승인자는 예약할 수 있다.
        assertThatCode(() -> workflowService.scheduleRevision(5L, 9L, at, "approver1"))
                .doesNotThrowAnyException();
    }

    @Test
    void authorCannotDirectlyPublishOrScheduleOwnDraft() {
        // 상신하지 않은 DRAFT라도 작성자·최종 수정자 본인의 직접 발행·예약은 자기 승인 우회다.
        LocalDateTime at = LocalDateTime.now(java.time.ZoneOffset.UTC).plusDays(1);
        when(contentMapper.selectRevisionById(9L)).thenReturn(revision(9L, "DRAFT", null));
        when(contentMapper.selectRevisionUpdatedBy(9L)).thenReturn("author1");
        assertThatThrownBy(() -> workflowService.scheduleRevision(5L, 9L, at, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        assertThatThrownBy(() -> workflowService.applyStatusRequest(5L, 9L, "PUBLISHED", null, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        verify(contentMapper, never()).updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any());
    }

    @Test
    void rejectedRevisionCannotBeScheduledBySubmitter() {
        LocalDateTime at = LocalDateTime.now(java.time.ZoneOffset.UTC).plusDays(1);
        when(contentMapper.selectRevisionById(9L)).thenReturn(revision(9L, "REJECTED", null));
        when(contentMapper.selectLatestSubmitActorByRevisionId(9L)).thenReturn("author1");
        assertThatThrownBy(() -> workflowService.scheduleRevision(5L, 9L, at, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
    }

    @Test
    void expiredRevisionCannotBePublished() {
        when(contentMapper.selectRevisionById(9L))
                .thenReturn(revision(9L, "DRAFT", LocalDateTime.now(java.time.ZoneOffset.UTC).minusHours(1)));
        assertThatThrownBy(() -> workflowService.applyStatusRequest(5L, 9L, "PUBLISHED", null, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_INPUT);
        verify(contentMapper, never()).updateMasterFromRevision(
                any(), any(), any(), any(), any(), anyString(), any());
    }

    @Test
    void restoreRevisionCreatesNewWorkingRevision() {
        ContentResponse existing = ContentResponse.from(contentRow("PUBLISHED"));
        when(queryService.findById(5L)).thenReturn(existing);
        when(contentMapper.selectRevisionByContentAndId(5L, 7L)).thenReturn(revision(7L, "MERGED", null));
        when(contentMapper.selectActiveRevisionByContentId(5L)).thenReturn(null);
        when(contentMapper.selectMaxRevisionVersion(5L)).thenReturn(4);
        when(contentMapper.insertRevisionAndReturn(any())).thenReturn(revision(11L, "EDITING_IN_PROGRESS", null));
        revisionService.restoreRevision(5L, 7L, "author1");
        ArgumentCaptor<ContentRevisionWriteRequest> captor =
                ArgumentCaptor.forClass(ContentRevisionWriteRequest.class);
        verify(contentMapper).insertRevisionAndReturn(captor.capture());
        assertThat(captor.getValue().version()).isEqualTo(5);
        assertThat(captor.getValue().workflowStatus()).isEqualTo("EDITING_IN_PROGRESS");
        verify(contentMapper).setActiveRevisionId(5L, 11L);
    }

    @Test
    void restoreRejectedWhilePendingOrScheduled() {
        when(queryService.findById(5L)).thenReturn(ContentResponse.from(contentRow("PUBLISHED")));
        when(contentMapper.selectRevisionByContentAndId(5L, 7L)).thenReturn(revision(7L, "MERGED", null));
        when(contentMapper.selectActiveRevisionByContentId(5L)).thenReturn(revision(9L, "SCHEDULED", null));
        assertThatThrownBy(() -> revisionService.restoreRevision(5L, 7L, "author1"))
                .isInstanceOf(BusinessException.class);
        verify(contentMapper, never()).insertRevisionAndReturn(any());
    }

    @Test
    void deleteToTrashCancelsPendingWork() {
        when(queryService.findById(5L)).thenReturn(ContentResponse.from(contentRow("PUBLISHED")));
        when(contentMapper.selectActiveRevisionByContentId(5L)).thenReturn(revision(9L, "PENDING_APPROVAL", null));
        when(contentMapper.updateSoftDelete(5L, "author1")).thenReturn(1);
        trashService.deleteToTrash(5L, "author1");
        ArgumentCaptor<RevisionWorkflowUpdateRequest> captor =
                ArgumentCaptor.forClass(RevisionWorkflowUpdateRequest.class);
        verify(contentMapper).updateRevisionWorkflow(captor.capture());
        assertThat(captor.getValue().workflowStatus()).isEqualTo("CANCELLED");
        verify(contentMapper).setActiveRevisionId(5L, null);
        verify(deployEventMapper).insert(eq("CONTENT"), eq(5L), eq("CONTENT_DELETED"), anyMap());
    }

    @Test
    void restoreFromTrashRejectsSlugConflict() {
        when(contentMapper.selectTrashedById(5L)).thenReturn(contentRow("PUBLISHED"));
        when(contentMapper.selectMasterSlug(5L)).thenReturn("hello");
        when(contentMapper.countBySlugAndSiteNodeExcludingId("hello", null, 5L)).thenReturn(1L);
        assertThatThrownBy(() -> trashService.restoreFromTrash(5L, "author1"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.CONTENT_SLUG_DUPLICATE);
        verify(contentMapper, never()).updateRestoreFromTrash(anyLong());
    }

    @Test
    void purgeOnlyForTrashedContent() {
        when(contentMapper.selectTrashedById(5L)).thenReturn(null);
        assertThatThrownBy(() -> trashService.purge(5L)).isInstanceOf(BusinessException.class);
        verify(contentMapper, never()).delete(anyLong());
    }
}
