package com.sunset.cms.publish.content.mapper;

import com.sunset.cms.common.dto.response.ContentInternalResponse;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.publish.content.dto.response.ModuleMenuInternalResponse;
import com.sunset.cms.publish.content.dto.response.SiteNodeInternalResponse;
import com.sunset.cms.publish.content.dto.response.SiteTreeNodeInternalResponse;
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

    ContentInternalResponse selectPublishedBySlug(@Param("slug") String slug);

    List<ContentInternalResponse> selectAllPublished(@Param("offset") int offset, @Param("limit") int limit);

    long countAllPublished();

    /** 언어별 발행 목록. 언어 미지정 콘텐츠는 기본 언어(ko)로 간주한다. */
    List<ContentInternalResponse> selectAllPublishedByLocale(
            @Param("offset") int offset, @Param("limit") int limit,
            @Param("locale") String locale);

    long countAllPublishedByLocale(@Param("locale") String locale);

    List<ContentInternalResponse> selectPublishedByPathPrefix(
            @Param("pathPrefix") String pathPrefix,
            @Param("offset") int offset,
            @Param("limit") int limit,
            @Param("locale") String locale
    );

    long countPublishedByPathPrefix(
            @Param("pathPrefix") String pathPrefix,
            @Param("locale") String locale);

    ContentInternalResponse selectPublishedBySiteNodeId(@Param("siteNodeId") Long siteNodeId);

    /** 부모 노드 ID + 마지막 URL 세그먼트(slug)로 발행 콘텐츠 1건 */
    ContentInternalResponse selectPublishedBySiteNodeIdAndSlug(
            @Param("siteNodeId") Long siteNodeId,
            @Param("slug") String slug);

    SiteNodeInternalResponse selectSiteNodeByPath(@Param("path") String path);

    List<ModuleMenuInternalResponse> selectTopLevelModuleMenus();

    /** ACTIVE 사이트 노드 전체(메뉴 트리 구성용). 루트 포함, 정렬 순. */
    List<SiteTreeNodeInternalResponse> selectSiteTree();

    /** {@code service_status = PUBLISHED} 인 콘텐츠만 1을 반환한다. */
    long countPublishedByContentId(@Param("contentId") long contentId);
}
