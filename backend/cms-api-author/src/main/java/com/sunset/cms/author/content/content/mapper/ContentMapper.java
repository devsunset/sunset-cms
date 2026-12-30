package com.sunset.cms.author.content.content.mapper;

import com.sunset.cms.common.dto.response.ContentInternalResponse;

import com.sunset.cms.author.content.content.dto.request.ContentListFilterInternalRequest;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionSnapshotUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
/**
 * ContentMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface ContentMapper {

    /** INSERT 후 생성된 ID는 idHolder.id에 설정됨 (RETURNING id) */
    void insert(@Param("title") String title,
                @Param("slug") String slug,
                @Param("metadata") Map<String, Object> metadata,
                @Param("authorId") String authorId,
                @Param("siteNodeId") Long siteNodeId,
                @Param("contentTypeId") Long contentTypeId,
                @Param("expiresAt") LocalDateTime expiresAt,
                @Param("idHolder") Map<String, Object> idHolder);

    /** INSERT 후 생성된 행 전체 반환 (RETURNING). 조회 1회 절감용. */
    ContentInternalResponse insertAndReturn(@Param("title") String title,
                                    @Param("slug") String slug,
                                    @Param("metadata") Map<String, Object> metadata,
                                    @Param("authorId") String authorId,
                                    @Param("siteNodeId") Long siteNodeId,
                                    @Param("contentTypeId") Long contentTypeId,
                                    @Param("expiresAt") LocalDateTime expiresAt);

    ContentInternalResponse selectById(@Param("id") Long id);

    ContentInternalResponse selectBySlug(@Param("slug") String slug);

    /** 라이브(마스터 cms_content)만 슬러그로 조회. */
    ContentInternalResponse selectLiveBySlug(@Param("slug") String slug);

    /** 라이브(마스터 cms_content)만 id로 조회. */
    ContentInternalResponse selectLiveById(@Param("id") Long id);

    /** 활성 리비전(cms_content_revision)만 슬러그로 조회. */
    ContentInternalResponse selectActiveRevisionBySlug(@Param("slug") String slug);

    /** 활성 리비전(cms_content_revision)만 마스터 콘텐츠 id로 조회(미리보기 등). */
    ContentInternalResponse selectActiveRevisionAsContentByContentId(@Param("contentId") Long contentId);

    List<ContentInternalResponse> selectAll(
            @Param("offset") int offset,
            @Param("limit") int limit,
            @Param("f") ContentListFilterInternalRequest filter,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    long countAll(@Param("f") ContentListFilterInternalRequest filter);

    List<ContentInternalResponse> selectPendingApprovals(
            @Param("offset") int offset,
            @Param("limit") int limit,
            @Param("q") String q,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    long countPendingApprovals(@Param("q") String q);

    /** 동일 site_node(부모 경로) 범위에서 슬러그 중복 여부. siteNodeId가 null이면 site_node_id IS NULL인 행끼리만 비교. */
    long countBySlugAndSiteNodeExcludingId(
            @Param("slug") String slug,
            @Param("siteNodeId") Long siteNodeId,
            @Param("excludeId") Long excludeId);

    void updateMasterFromRevision(
            @Param("id") Long id,
            @Param("title") String title,
            @Param("slug") String slug,
            @Param("metadata") Map<String, Object> metadata,
            @Param("contentTypeId") Long contentTypeId,
            @Param("serviceStatus") String serviceStatus,
            @Param("expiresAt") LocalDateTime expiresAt);

    void updateMasterServiceStatus(@Param("id") Long id, @Param("serviceStatus") String serviceStatus);

    void setActiveRevisionId(@Param("id") Long id, @Param("activeRevisionId") Long activeRevisionId);

    void updateMasterSiteNodeId(@Param("id") Long id, @Param("siteNodeId") Long siteNodeId);

    /** 작업본 저장 시 마스터 {@code cms_content.content_type_id}를 리비전과 동기화한다. */
    void updateMasterContentTypeId(@Param("id") Long id, @Param("contentTypeId") Long contentTypeId);

    ContentRevisionInternalResponse selectRevisionById(@Param("revisionId") Long revisionId);

    ContentRevisionInternalResponse selectActiveRevisionByContentId(@Param("contentId") Long contentId);

    ContentRevisionInternalResponse insertRevisionAndReturn(@Param("req") ContentRevisionWriteRequest req);

    void updateRevisionSnapshot(@Param("req") RevisionSnapshotUpdateRequest req);

    void updateRevisionWorkflow(@Param("req") RevisionWorkflowUpdateRequest req);

    ContentRevisionInternalResponse selectLatestPendingRevision(@Param("contentId") Long contentId);

    /** 해당 리비전의 최근 상신(SUBMIT) 행위자. 자기 승인 방지 판단용이며 없으면 null. */
    String selectLatestSubmitActorByRevisionId(@Param("revisionId") Long revisionId);

    /** 리비전 최종 수정자(updated_by). 직접 발행·예약의 자기 승인 판단용이며 없으면 null. */
    String selectRevisionUpdatedBy(@Param("revisionId") Long revisionId);

    /** 콘텐츠 원작성자(author_id). 직접 발행·예약의 자기 승인 판단용이며 없으면 null. */
    String selectContentAuthorId(@Param("contentId") Long contentId);

    /** 라이브 마스터 만료 시각만 갱신한다(발행 콘텐츠 만료 설정·해제 즉시 반영). */
    int updateMasterExpiresAt(@Param("id") Long id, @Param("expiresAt") LocalDateTime expiresAt);

    /** 마스터 슬러그(활성 작업본 슬러그와 다를 수 있음). 휴지통 복원 충돌 검사용. */
    String selectMasterSlug(@Param("id") Long id);

    /** 마스터 만료 시각. 휴지통 복원 시 만료된 발행 콘텐츠 판정용. */
    LocalDateTime selectMasterExpiresAt(@Param("id") Long id);

    /** 콘텐츠 유형 상태(ACTIVE 등). 리비전 복원 시 비활성 유형 복사 방지용. */
    String selectContentTypeStatus(@Param("contentTypeId") Long contentTypeId);

    /**
     * 진행 중 발행 결재(SUBMITTED·IN_REVIEW·APPROVED·PROCESSING)가 이 리비전을
     * 대상으로 하는 건수. 레거시 항목(revision_id NULL)은 콘텐츠 기준으로 센다.
     */
    long countActiveDeployRequestsForRevision(
            @Param("contentId") Long contentId, @Param("revisionId") Long revisionId);

    void insertApprovalLog(@Param("contentId") Long contentId,
                           @Param("revisionId") Long revisionId,
                           @Param("action") String action,
                           @Param("fromStatus") String fromStatus,
                           @Param("toStatus") String toStatus,
                           @Param("comment") String comment,
                           @Param("actorUserId") String actorUserId);

    void update(@Param("id") Long id,
                @Param("title") String title,
                @Param("slug") String slug,
                @Param("metadata") Map<String, Object> metadata);

    /** UPDATE 후 변경 행 전체 반환 (RETURNING). 조회 1회 절감. */
    ContentInternalResponse updateAndReturn(@Param("id") Long id,
                                    @Param("title") String title,
                                    @Param("slug") String slug,
                                    @Param("metadata") Map<String, Object> metadata,
                                    @Param("status") String status);

    void updateStatus(@Param("id") Long id, @Param("status") String status);

    /** updateStatus 후 변경 행 전체 반환 (RETURNING). */
    ContentInternalResponse updateStatusAndReturn(@Param("id") Long id, @Param("status") String status);

    /** 휴지통 목록(삭제 최신순). q는 제목·슬러그 검색. */
    List<ContentInternalResponse> selectTrash(
            @Param("offset") int offset, @Param("limit") int limit, @Param("q") String q);

    long countTrash(@Param("q") String q);

    /** 휴지통에 있는 콘텐츠만 조회(복원·영구 삭제 판단용). 없으면 null. */
    ContentInternalResponse selectTrashedById(@Param("id") Long id);

    /** 휴지통 이동(소프트 삭제). 이미 휴지통이면 0. */
    int updateSoftDelete(@Param("id") Long id, @Param("deletedBy") String deletedBy);

    /** 휴지통 복원. 휴지통에 없으면 0. */
    int updateRestoreFromTrash(@Param("id") Long id);

    /** 리비전 이력 목록(버전 최신순). */
    List<ContentRevisionInternalResponse> selectRevisionsByContentId(
            @Param("contentId") Long contentId, @Param("offset") int offset, @Param("limit") int limit);

    long countRevisionsByContentId(@Param("contentId") Long contentId);

    /** 콘텐츠 소속 리비전만 조회(다른 콘텐츠 리비전 접근 차단). */
    ContentRevisionInternalResponse selectRevisionByContentAndId(
            @Param("contentId") Long contentId, @Param("revisionId") Long revisionId);

    Integer selectMaxRevisionVersion(@Param("contentId") Long contentId);

    /** 영구 삭제. 휴지통에 있는 행만 삭제된다(정상 콘텐츠 직접 삭제 방지). */
    void delete(@Param("id") Long id);
}
