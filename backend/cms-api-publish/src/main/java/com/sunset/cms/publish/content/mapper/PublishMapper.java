package com.sunset.cms.publish.content.mapper;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.publish.content.dto.row.ModuleMenuRow;
import com.sunset.cms.publish.content.dto.row.SiteNodeRow;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
/**
 * PublishMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface PublishMapper {

    ContentResponse findPublishedBySlug(@Param("slug") String slug);

    List<ContentResponse> findAllPublished(@Param("offset") int offset, @Param("limit") int limit);

    long countAllPublished();

    List<ContentResponse> findPublishedByPathPrefix(
            @Param("pathPrefix") String pathPrefix,
            @Param("offset") int offset,
            @Param("limit") int limit
    );

    long countPublishedByPathPrefix(@Param("pathPrefix") String pathPrefix);

    ContentResponse findPublishedBySiteNodeId(@Param("siteNodeId") Long siteNodeId);

    /** 부모 노드 ID + 마지막 URL 세그먼트(slug)로 발행 콘텐츠 1건 */
    ContentResponse findPublishedBySiteNodeIdAndSlug(
            @Param("siteNodeId") Long siteNodeId,
            @Param("slug") String slug);

    SiteNodeRow findSiteNodeByPath(@Param("path") String path);

    List<ModuleMenuRow> findTopLevelModuleMenus();

    /** {@code service_status = PUBLISHED} 인 콘텐츠만 1을 반환한다. */
    long countPublishedByContentId(@Param("contentId") long contentId);
}
