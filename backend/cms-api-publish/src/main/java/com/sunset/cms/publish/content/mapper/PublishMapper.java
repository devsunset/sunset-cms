package com.sunset.cms.publish.content.mapper;

import com.sunset.cms.common.dto.row.ContentRow;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.publish.content.dto.row.ModuleMenuRow;
import com.sunset.cms.publish.content.dto.row.SiteNodeRow;
import com.sunset.cms.publish.content.dto.row.SiteTreeNodeRow;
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

    ContentRow selectPublishedBySlug(@Param("slug") String slug);

    List<ContentRow> selectAllPublished(@Param("offset") int offset, @Param("limit") int limit);

    long countAllPublished();

    /** 언어별 발행 목록. 언어 미지정 콘텐츠는 기본 언어(ko)로 간주한다. */
    List<ContentRow> selectAllPublishedByLocale(
            @Param("offset") int offset, @Param("limit") int limit,
            @Param("locale") String locale);

    long countAllPublishedByLocale(@Param("locale") String locale);

    List<ContentRow> selectPublishedByPathPrefix(
            @Param("pathPrefix") String pathPrefix,
            @Param("offset") int offset,
            @Param("limit") int limit
    );

    long countPublishedByPathPrefix(@Param("pathPrefix") String pathPrefix);

    ContentRow selectPublishedBySiteNodeId(@Param("siteNodeId") Long siteNodeId);

    /** 부모 노드 ID + 마지막 URL 세그먼트(slug)로 발행 콘텐츠 1건 */
    ContentRow selectPublishedBySiteNodeIdAndSlug(
            @Param("siteNodeId") Long siteNodeId,
            @Param("slug") String slug);

    SiteNodeRow selectSiteNodeByPath(@Param("path") String path);

    List<ModuleMenuRow> selectTopLevelModuleMenus();

    /** ACTIVE 사이트 노드 전체(메뉴 트리 구성용). 루트 포함, 정렬 순. */
    List<SiteTreeNodeRow> selectSiteTree();

    /** {@code service_status = PUBLISHED} 인 콘텐츠만 1을 반환한다. */
    long countPublishedByContentId(@Param("contentId") long contentId);
}
