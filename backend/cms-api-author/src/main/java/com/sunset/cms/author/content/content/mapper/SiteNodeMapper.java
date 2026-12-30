package com.sunset.cms.author.content.content.mapper;

import com.sunset.cms.author.content.content.dto.response.SiteNodeInternalResponse;
import com.sunset.cms.author.content.content.dto.request.SiteNodeWriteRequest;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
/**
 * SiteNodeMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface SiteNodeMapper {

    SiteNodeInternalResponse selectById(@Param("id") Long id);

    SiteNodeInternalResponse selectByPath(@Param("path") String path);

    long countByPathExcludingId(@Param("path") String path, @Param("excludeId") Long excludeId);

    List<SiteNodeInternalResponse> selectAllOrdered();

    SiteNodeInternalResponse insertAndReturn(@Param("req") SiteNodeWriteRequest req);

    SiteNodeInternalResponse updateAndReturn(@Param("req") SiteNodeWriteRequest req);

    int updatePathPrefix(@Param("oldPrefix") String oldPrefix, @Param("newPrefix") String newPrefix);

    long countDescendantsByPathPrefix(@Param("pathPrefix") String pathPrefix, @Param("excludeId") Long excludeId);

    long countLinkedContentsByPathPrefix(@Param("pathPrefix") String pathPrefix);

    int softDeleteById(@Param("id") Long id);

    /** 메뉴 삭제 시 메뉴 범위 CSS 테마 할당을 지운다(대상 없는 할당 방지). */
    int deleteCssThemeAssignmentByMenu(@Param("id") Long id);
}
