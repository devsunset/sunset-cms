package com.sunset.cms.author.site.css.mapper;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeInsertInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeListRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateInternalRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeContentTargetInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeMenuTargetInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeResolvedInternalResponse;
import com.sunset.cms.author.site.css.dto.response.CssThemeVersionInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * CSS 테마·할당 데이터 접근 계약.
 * 우선순위 해석(게시물 > 메뉴 상위 상속 > 메인 > 전체)은 selectResolvedTheme SQL이 담당한다.
 */
@Mapper
public interface CssThemeMapper {
    List<CssThemeInternalResponse> selectThemes(@Param("filter") CssThemeListRequest filter);

    CssThemeInternalResponse selectTheme(@Param("id") long id);

    Long insertTheme(@Param("body") CssThemeInsertInternalRequest body, @Param("userId") String userId);

    /**
     * expectedVersion과 현재 version이 같을 때만 수정하고 version을 1 올린다.
     * 이름·설명만 바꿔도, 본문이 같아도 모든 수정에서 version이 오른다.
     * 반환 0이면 그 사이 다른 수정이 있었거나 테마가 삭제된 것이다.
     */
    int updateTheme(@Param("id") long id, @Param("body") CssThemeUpdateInternalRequest body,
                    @Param("expectedVersion") int expectedVersion, @Param("userId") String userId);

    /** 적용 중인 테마는 지우지 않는다(할당 존재 검사를 삭제와 한 문장으로 묶는다). */
    int deleteTheme(@Param("id") long id);

    /** 내장 샘플(source=SAMPLE) 본문·이력과 같은 해시인지 센다. SAMPLE 출처 검증용. */
    long countSampleCss(@Param("contentHash") String contentHash);

    /** 메뉴 할당 대상 목록(루트·삭제 노드 제외, 경로순). */
    List<CssThemeMenuTargetInternalResponse> selectMenuTargets();

    /** slug로 게시물 할당 대상을 찾는다. siteNodeId가 있으면 그 메뉴 아래로 좁힌다. */
    List<CssThemeContentTargetInternalResponse> selectContentTargetsBySlug(
            @Param("slug") String slug, @Param("siteNodeId") Long siteNodeId);

    /** menuId가 게시물이 속한 메뉴 자신이거나 그 상위 메뉴인지 센다. */
    long countMenuAncestorOfContent(@Param("contentId") long contentId, @Param("menuId") long menuId);

    List<CssThemeVersionInternalResponse> selectVersions(@Param("themeId") long themeId);

    CssThemeVersionInternalResponse selectVersion(
            @Param("themeId") long themeId, @Param("version") int version);

    int insertVersion(@Param("themeId") long themeId, @Param("version") int version,
                      @Param("cssBody") String cssBody, @Param("contentHash") String contentHash,
                      @Param("note") String note, @Param("userId") String userId);

    List<CssThemeAssignmentInternalResponse> selectAssignments();

    CssThemeAssignmentInternalResponse selectAssignment(
            @Param("scope") String scope, @Param("targetId") Long targetId);

    /** 같은 범위·대상의 할당은 한 건만 유지한다(있으면 테마 교체, 없으면 등록). */
    int upsertAssignment(@Param("body") CssThemeAssignmentRequest body, @Param("userId") String userId);

    int deleteAssignment(@Param("scope") String scope, @Param("targetId") Long targetId);

    long countSiteNode(@Param("id") long id);

    long countContent(@Param("id") long id);

    /**
     * 실제 적용될 테마를 우선순위로 해석한다.
     * menuId가 없으면 게시물이 속한 메뉴에서 상속을 시작한다.
     */
    CssThemeResolvedInternalResponse selectResolvedTheme(
            @Param("menuId") Long menuId, @Param("contentId") Long contentId, @Param("home") boolean home);
}
