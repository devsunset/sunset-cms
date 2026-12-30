package com.sunset.cms.publish.site.mapper;

import com.sunset.cms.publish.site.dto.response.PublicAssetFileKeyInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicBannerInternalResponse;
import com.sunset.cms.publish.site.dto.response.PublicPopupInternalResponse;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * PublicSiteMapper 인터페이스.
 *
 * 배너·팝업 공개 조회와 배너 노출·클릭 기록. 조회는 활성(active) + 노출 기간 내 행만 반환한다.
 */
@Mapper
public interface PublicSiteMapper {

    /**
     * placement가 null이면 전체 placement, 아니면 해당 placement만. placement·sortOrder 순.
     * locale이 있으면 해당 언어 배너와 언어 미지정(전체 언어) 배너만 반환한다.
     */
    List<PublicBannerInternalResponse> selectActiveBanners(
            @Param("placement") String placement,
            @Param("locale") String locale,
            @Param("now") OffsetDateTime now);

    /** channel(WEB/MOBILE)은 ALL 포함 매칭, path는 target_path 접두 매칭. priority 순. */
    List<PublicPopupInternalResponse> selectActivePopups(
            @Param("channel") String channel,
            @Param("path") String path,
            @Param("now") OffsetDateTime now);

    /**
     * 레거시 Author 프록시 경로로 저장된 배너·팝업 이미지를 공개 경로로 바꾸기 위한
     * 자산 file_key 조회. 삭제된 자산은 제외한다(변환 불가 → 이미지 미노출).
     */
    List<PublicAssetFileKeyInternalResponse> selectAssetFileKeys(@Param("ids") Collection<Long> ids);

    /** 활성 배너일 때만 노출·클릭 이벤트를 기록한다(A/B 그룹·변형은 배너 행에서 복사). */
    int insertBannerEvent(
            @Param("bannerId") long bannerId,
            @Param("eventType") String eventType,
            @Param("locale") String locale,
            @Param("device") String device,
            @Param("visitorKey") String visitorKey);
}
