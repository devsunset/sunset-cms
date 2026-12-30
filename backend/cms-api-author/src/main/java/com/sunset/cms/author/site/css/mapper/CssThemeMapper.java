package com.sunset.cms.author.site.css.mapper;

import com.sunset.cms.author.site.css.dto.request.CssThemeAssignmentRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeInsertInternalRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeListRequest;
import com.sunset.cms.author.site.css.dto.request.CssThemeUpdateInternalRequest;
import com.sunset.cms.author.site.css.dto.response.CssThemeAssignmentInternalResponse;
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

    int updateTheme(@Param("id") long id, @Param("body") CssThemeUpdateInternalRequest body,
                    @Param("userId") String userId);

    int deleteTheme(@Param("id") long id);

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
