package com.sunset.cms.author.content.deploy.mapper;

import com.sunset.cms.author.content.deploy.dto.params.DeployQueueListPagingParams;
import com.sunset.cms.author.content.deploy.dto.params.DeployQueueScopedFilterParams;
import com.sunset.cms.author.content.deploy.dto.row.DeployActorApproverRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployContentTitleSlugRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployDetailHeaderRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployDetailItemRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployLatestRequestByContentRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployListRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStageApproverFlatRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStageApproverStatsRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStatusCountRow;
import com.sunset.cms.author.content.deploy.dto.row.DeployStatusRow;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * DeployMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface DeployMapper {

    /** After INSERT, generated deploy request PK is set on {@code idHolder.id}. */
    void insertDeployRequestAndReturnId(
            @Param("requestType") String requestType,
            @Param("priority") String priority,
            @Param("requestedBy") String requestedBy,
            @Param("scheduleAt") OffsetDateTime scheduleAt,
            @Param("message") String message,
            @Param("approvalLineId") Long approvalLineId,
            @Param("idHolder") Map<String, Object> idHolder
    );

    void insertDeployRequestItem(
            @Param("deployRequestId") long deployRequestId,
            @Param("contentId") long contentId,
            @Param("revisionId") Long revisionId,
            @Param("contentSnapshot") Map<String, Object> contentSnapshot
    );

    /** After INSERT, generated stage PK is set on {@code idHolder.id}. */
    void insertStageAndReturnId(
            @Param("deployRequestId") long deployRequestId,
            @Param("stageNo") int stageNo,
            @Param("rule") String rule,
            @Param("idHolder") Map<String, Object> idHolder
    );

    void insertStageApprover(
            @Param("stageId") long stageId,
            @Param("approverUserId") String approverUserId,
            @Param("sortOrder") int sortOrder
    );

    void insertCheckResult(
            @Param("deployRequestId") long deployRequestId,
            @Param("checkCode") String checkCode,
            @Param("status") String status,
            @Param("message") String message
    );

    long countContentIds(@Param("ids") List<Long> ids);

    /** 신청 시점 활성 작업 리비전 ID. 결재 대상 스냅샷 고정용이며 없으면 null. */
    Long selectActiveRevisionIdByContentId(@Param("contentId") Long contentId);

    /** 발행 요청 항목에 넣을 제목·슬러그 스냅샷(cms_content 마스터 기준). */
    List<DeployContentTitleSlugRow> selectContentTitleSlugByIds(@Param("ids") List<Long> ids);

    List<Long> selectPublishedContentIdsAmong(@Param("ids") List<Long> ids);

    List<DeployListRow> selectRequestedList(
            @Param("requestedBy") String requestedBy,
            @Param("status") String status,
            @Param("offset") int offset,
            @Param("limit") int limit
    );

    long countRequestedList(@Param("requestedBy") String requestedBy, @Param("status") String status);

    List<DeployListRow> selectQueueList(
            @Param("q") DeployQueueScopedFilterParams q,
            @Param("page") DeployQueueListPagingParams page
    );

    long countQueueList(@Param("q") DeployQueueScopedFilterParams q);

    List<DeployStatusCountRow> selectQueueStatusCounts(@Param("q") DeployQueueScopedFilterParams q);

    DeployStatusRow selectStatusForUpdate(@Param("deployRequestId") long deployRequestId);

    List<String> selectCurrentStageApproverIds(@Param("deployRequestId") long deployRequestId);

    int cancelByRequester(
            @Param("deployRequestId") long deployRequestId,
            @Param("requestedBy") String requestedBy
    );

    List<DeployLatestRequestByContentRow> selectLatestRequestsByContentIds(@Param("ids") List<Long> ids);

    DeployDetailHeaderRow selectDeployDetailHeader(@Param("deployRequestId") long deployRequestId);

    List<DeployDetailItemRow> selectDeployDetailItems(@Param("deployRequestId") long deployRequestId);

    List<DeployStageApproverFlatRow> selectDeployStageApproversFlat(@Param("deployRequestId") long deployRequestId);

    DeployActorApproverRow selectCurrentStageActorApprover(
            @Param("deployRequestId") long deployRequestId,
            @Param("actorUserId") String actorUserId
    );

    DeployStageApproverStatsRow selectStageApproverStats(@Param("stageId") long stageId);

    Integer selectMaxStageNo(@Param("deployRequestId") long deployRequestId);

    List<String> selectStageApproverUserIds(
            @Param("deployRequestId") long deployRequestId,
            @Param("stageNo") int stageNo
    );

    int updateApproverDecision(
            @Param("approverRowId") long approverRowId,
            @Param("decision") String decision,
            @Param("comment") String comment
    );

    int updateStageCountsAndStatus(
            @Param("stageId") long stageId,
            @Param("approved") int approved,
            @Param("rejected") int rejected,
            @Param("status") String status
    );

    int updateDeployRequestAfterDecision(
            @Param("deployRequestId") long deployRequestId,
            @Param("status") String status,
            @Param("currentStageNo") Integer currentStageNo
    );
}
