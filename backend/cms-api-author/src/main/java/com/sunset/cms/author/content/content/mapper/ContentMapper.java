package com.sunset.cms.author.content.content.mapper;

import com.sunset.cms.common.dto.row.ContentRow;

import com.sunset.cms.author.content.content.dto.params.ContentListFilterParams;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.row.ContentRevisionRow;
import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionSnapshotUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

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
                @Param("idHolder") Map<String, Object> idHolder);

    /** INSERT 후 생성된 행 전체 반환 (RETURNING). 조회 1회 절감용. */
    ContentRow insertAndReturn(@Param("title") String title,
                                    @Param("slug") String slug,
                                    @Param("metadata") Map<String, Object> metadata,
                                    @Param("authorId") String authorId,
                                    @Param("siteNodeId") Long siteNodeId,
                                    @Param("contentTypeId") Long contentTypeId);

    ContentRow selectById(@Param("id") Long id);

    ContentRow selectBySlug(@Param("slug") String slug);

    /** 라이브(마스터 cms_content)만 슬러그로 조회. */
    ContentRow selectLiveBySlug(@Param("slug") String slug);

    /** 라이브(마스터 cms_content)만 id로 조회. */
    ContentRow selectLiveById(@Param("id") Long id);

    /** 활성 리비전(cms_content_revision)만 슬러그로 조회. */
    ContentRow selectActiveRevisionBySlug(@Param("slug") String slug);

    /** 활성 리비전(cms_content_revision)만 마스터 콘텐츠 id로 조회(미리보기 등). */
    ContentRow selectActiveRevisionAsContentByContentId(@Param("contentId") Long contentId);

    List<ContentRow> selectAll(
            @Param("offset") int offset,
            @Param("limit") int limit,
            @Param("f") ContentListFilterParams filter,
            @Param("sortBy") String sortBy,
            @Param("sortDir") String sortDir);

    long countAll(@Param("f") ContentListFilterParams filter);

    List<ContentRow> selectPendingApprovals(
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
            @Param("serviceStatus") String serviceStatus);

    void updateMasterServiceStatus(@Param("id") Long id, @Param("serviceStatus") String serviceStatus);

    void setActiveRevisionId(@Param("id") Long id, @Param("activeRevisionId") Long activeRevisionId);

    void updateMasterSiteNodeId(@Param("id") Long id, @Param("siteNodeId") Long siteNodeId);

    /** 작업본 저장 시 마스터 {@code cms_content.content_type_id}를 리비전과 동기화한다. */
    void updateMasterContentTypeId(@Param("id") Long id, @Param("contentTypeId") Long contentTypeId);

    ContentRevisionRow selectRevisionById(@Param("revisionId") Long revisionId);

    ContentRevisionRow selectActiveRevisionByContentId(@Param("contentId") Long contentId);

    ContentRevisionRow insertRevisionAndReturn(@Param("req") ContentRevisionWriteRequest req);

    void updateRevisionSnapshot(@Param("req") RevisionSnapshotUpdateRequest req);

    void updateRevisionWorkflow(@Param("req") RevisionWorkflowUpdateRequest req);

    ContentRevisionRow selectLatestPendingRevision(@Param("contentId") Long contentId);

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
    ContentRow updateAndReturn(@Param("id") Long id,
                                    @Param("title") String title,
                                    @Param("slug") String slug,
                                    @Param("metadata") Map<String, Object> metadata,
                                    @Param("status") String status);

    void updateStatus(@Param("id") Long id, @Param("status") String status);

    /** updateStatus 후 변경 행 전체 반환 (RETURNING). */
    ContentRow updateStatusAndReturn(@Param("id") Long id, @Param("status") String status);

    void delete(@Param("id") Long id);
}
