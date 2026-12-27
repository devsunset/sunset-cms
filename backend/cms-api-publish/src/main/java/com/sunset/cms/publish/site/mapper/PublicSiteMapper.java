package com.sunset.cms.publish.site.mapper;

import com.sunset.cms.publish.site.dto.row.PublicBannerRow;
import com.sunset.cms.publish.site.dto.row.PublicPopupRow;
import java.time.OffsetDateTime;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * PublicSiteMapper 인터페이스.
 *
 * 배너·팝업 공개 조회 전용. 활성(active) + 노출 기간 내 행만 반환한다.
 */
@Mapper
public interface PublicSiteMapper {

    /** placement가 null이면 전체 placement, 아니면 해당 placement만. placement·sortOrder 순. */
    List<PublicBannerRow> selectActiveBanners(
            @Param("placement") String placement, @Param("now") OffsetDateTime now);

    /** channel(WEB/MOBILE)은 ALL 포함 매칭, path는 target_path 접두 매칭. priority 순. */
    List<PublicPopupRow> selectActivePopups(
            @Param("channel") String channel,
            @Param("path") String path,
            @Param("now") OffsetDateTime now);
}
