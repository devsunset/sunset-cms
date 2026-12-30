package com.sunset.cms.publish.css.mapper;

import com.sunset.cms.publish.css.dto.response.PublishCssThemeInternalResponse;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 공개 CSS 테마 조회 계약.
 * 우선순위 해석(게시물 > 메뉴 상위 상속 > 메인 > 전체)은 selectResolvedTheme SQL이 담당한다.
 */
@Mapper
public interface PublishCssThemeMapper {
    /**
     * 실제 적용될 테마를 우선순위로 해석한다.
     * menuId가 없으면 게시물이 속한 메뉴에서 상속을 시작하고,
     * 게시물 할당은 발행된 게시물에만 적용한다.
     */
    PublishCssThemeInternalResponse selectResolvedTheme(
            @Param("menuId") Long menuId, @Param("contentId") Long contentId, @Param("home") boolean home);

    /** 해시 URL로 CSS 본문을 조회한다. 같은 해시의 테마가 여럿이면 본문이 같으므로 한 건만 쓴다. */
    PublishCssThemeInternalResponse selectThemeByHash(@Param("contentHash") String contentHash);
}
