package com.sunset.cms.worker.processing.deploy.mapper;

import com.sunset.cms.common.dto.response.ContentInternalResponse;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.worker.processing.deploy.dto.response.ApprovedDeployInternalResponse;
import com.sunset.cms.worker.processing.deploy.dto.response.ContentDeployInternalResponse;
import com.sunset.cms.worker.processing.deploy.dto.response.DeployRequestItemInternalResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * ContentDeployMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */
@Mapper
public interface ContentDeployMapper {

    /** 발행 후처리 이벤트 1건 적재(Author API 가 동일 테이블에 insert). */
    void insert(@Param("aggregateType") String aggregateType,
                @Param("aggregateId") Long aggregateId,
                @Param("eventType") String eventType,
                @Param("payload") Map<String, Object> payload);

    /** 미처리 행 조회(락 없음). */
    List<ContentDeployInternalResponse> selectUnprocessed(@Param("limit") int limit);

    /** 미처리 행 {@code FOR UPDATE SKIP LOCKED} (워커 간 경쟁 시 스킵). */
    List<ContentDeployInternalResponse> selectUnprocessedForUpdate(@Param("limit") int limit);

    /** 처리 완료 및 {@code processed_at} 갱신. */
    void markProcessed(@Param("id") Long id);

    /** 예약 시각 도래한 {@code SCHEDULED} 리비전 목록(오래된 순, 상한 {@code limit}). */
    List<ContentRevisionInternalResponse> selectDueScheduledRevisions(@Param("limit") int limit);

    /** 리비전 행 잠금(예약 발행 한 건 처리용). */
    ContentRevisionInternalResponse selectRevisionByIdForUpdate(@Param("revisionId") Long revisionId);

    /** 리비전 단건 조회(잠금 없음). */
    ContentRevisionInternalResponse selectRevisionById(@Param("revisionId") Long revisionId);

    /** 콘텐츠 ID 로 발행 스냅샷(색인·검증용). */
    ContentInternalResponse selectById(@Param("id") Long id);

    /** 리비전 스냅샷을 마스터 컬럼에 반영·버전 증가·{@code published_at} 갱신. 반영 행 수 반환. */
    int updateMasterFromRevision(@Param("id") Long id,
                                  @Param("title") String title,
                                  @Param("slug") String slug,
                                  @Param("metadata") Map<String, Object> metadata,
                                  @Param("contentTypeId") Long contentTypeId,
                                  @Param("serviceStatus") String serviceStatus,
                                  @Param("expiresAt") LocalDateTime expiresAt);

    /** 리비전 워크플로·예약 시각 갱신. */
    void updateRevisionWorkflow(@Param("revisionId") Long revisionId,
                                @Param("workflowStatus") String workflowStatus,
                                @Param("scheduledPublishAt") LocalDateTime scheduledPublishAt);

    /** 승인 이력 기록. */
    void insertApprovalLog(@Param("contentId") Long contentId,
                           @Param("revisionId") Long revisionId,
                           @Param("action") String action,
                           @Param("fromStatus") String fromStatus,
                           @Param("toStatus") String toStatus,
                           @Param("comment") String comment,
                           @Param("actorUserId") String actorUserId);

    /** {@code cms_content.active_revision_id} 설정(머지 후 {@code null} 로 비울 수 있음). */
    void setActiveRevisionId(@Param("id") Long id,
                             @Param("activeRevisionId") Long activeRevisionId);

    /** 콘텐츠 마스터가 참조 중인 작업 리비전 ID(active_revision_id). */
    Long selectActiveRevisionIdByContentId(@Param("contentId") Long contentId);

    /** 콘텐츠 서비스 상태만 갱신(발행 취소 등). */
    void updateContentServiceStatus(@Param("id") Long id, @Param("serviceStatus") String serviceStatus);

    /** 승인 완료·예약 도래·워커 미처리 {@code cms_deploy_request} 행(락). */
    List<ApprovedDeployInternalResponse> selectDueApprovedDeployRequestsForUpdate(@Param("limit") int limit);

    List<Long> selectDeployRequestItemContentIds(@Param("deployRequestId") long deployRequestId);

    /** 신청 시점 고정 리비전을 포함한 요청 항목 목록. */
    List<DeployRequestItemInternalResponse> selectDeployRequestItems(@Param("deployRequestId") long deployRequestId);

    void markDeployRequestProcessing(@Param("deployRequestId") long deployRequestId);

    void markDeployRequestDone(@Param("deployRequestId") long deployRequestId);

    void markDeployRequestFailed(@Param("deployRequestId") long deployRequestId);

    /** 만료 시각이 지난 발행 콘텐츠 ID 목록(오래 만료된 순, 상한 limit). */
    List<Long> selectExpiredPublishedContentIds(@Param("limit") int limit);

    /** 만료된 발행 콘텐츠를 ARCHIVED로 전환. 이미 전환·휴지통이면 0. */
    int updateArchiveExpiredContent(@Param("id") Long id);

    /** 보존 기간이 지난 휴지통 콘텐츠 영구 삭제. 삭제 건수 반환. */
    int deleteExpiredTrash(@Param("retentionDays") int retentionDays, @Param("limit") int limit);
}
