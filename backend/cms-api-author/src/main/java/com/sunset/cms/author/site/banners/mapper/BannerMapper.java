package com.sunset.cms.author.site.banners.mapper;

import com.sunset.cms.author.site.banners.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banners.dto.request.BannerSearchFilter;
import com.sunset.cms.author.site.banners.dto.row.BannerRow;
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
    List<BannerRow> selectBanners(@Param("filter") BannerSearchFilter filter);

    BannerRow findBanner(@Param("id") long id);

    int insertBanner(@Param("body") BannerUpsertRequest body, @Param("userId") String userId);

    int updateBanner(@Param("id") long id, @Param("body") BannerUpsertRequest body, @Param("userId") String userId);

    int deleteBanner(@Param("id") long id);
}
