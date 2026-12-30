package com.sunset.cms.author.site.banner.mapper;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banner.dto.request.BannerListRequest;
import com.sunset.cms.author.site.banner.dto.response.BannerInternalResponse;
import com.sunset.cms.author.site.banner.dto.response.BannerStatsInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
/**
 * BannerMapper 인터페이스.
 *
 * MyBatis SQL 매퍼와 연결되는 데이터 접근 계약을 정의한다.
 * 파라미터 바인딩과 결과 매핑 규약을 통해 DB 질의를 타입 안전하게 전달한다.
 */

@Mapper
public interface BannerMapper {
    List<BannerInternalResponse> selectBanners(@Param("filter") BannerListRequest filter);

    BannerInternalResponse selectBanner(@Param("id") long id);

    int insertBanner(@Param("body") BannerUpsertRequest body, @Param("userId") String userId);

    int updateBanner(@Param("id") long id, @Param("body") BannerUpsertRequest body, @Param("userId") String userId);

    int deleteBanner(@Param("id") long id);

    /** 배너별 노출·클릭 집계. 이벤트가 없는 배너도 0으로 포함한다. */
    List<BannerStatsInternalResponse> selectBannerStats();

    /**
     * 승자가 적용된 A/B 세그먼트(placement+그룹+언어+타게팅)를 초기화한다.
     * 가중치를 균등(50)으로 되돌리고 승자 표시를 지운다. 초기화한 행 수 반환.
     */
    int resetAbWinnerSegment(@Param("placementCode") String placementCode,
                             @Param("abGroup") String abGroup,
                             @Param("localeLang") String localeLang,
                             @Param("targeting") java.util.Map<String, Object> targeting);

    /** A/B 세그먼트의 과거 노출·클릭 이벤트를 지워 재판정을 처음부터 시작한다. */
    int deleteAbSegmentEvents(@Param("placementCode") String placementCode,
                              @Param("abGroup") String abGroup,
                              @Param("localeLang") String localeLang,
                              @Param("targeting") java.util.Map<String, Object> targeting);
}
