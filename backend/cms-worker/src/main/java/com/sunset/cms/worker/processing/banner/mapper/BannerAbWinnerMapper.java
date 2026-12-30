package com.sunset.cms.worker.processing.banner.mapper;

import com.sunset.cms.worker.processing.banner.dto.response.BannerAbVariantStatsInternalResponse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * A/B 승자 자동 적용용 배너 성과 조회와 가중치 고정.
 */
@Mapper
public interface BannerAbWinnerMapper {

    /** 활성 A/B 배너 전체의 변형별 노출·클릭 집계. */
    List<BannerAbVariantStatsInternalResponse> selectActiveAbVariantStats();

    /**
     * 세그먼트(placement+ab_group+언어+타게팅) 전 변형의 가중치를 승자 100·나머지 0으로
     * 고정하고 ab_winner_at을 기록한다. 이미 적용된 세그먼트는 건드리지 않는다.
     * 언어·타게팅이 다른 변형의 성과는 합산하지 않으며 승자도 강제하지 않는다.
     *
     * @return 갱신된 행 수
     */
    int applyAbWinner(
            @Param("placementCode") String placementCode,
            @Param("abGroup") String abGroup,
            @Param("localeLang") String localeLang,
            @Param("targetingText") String targetingText,
            @Param("winnerBannerId") long winnerBannerId);
}
