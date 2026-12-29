package com.sunset.cms.author.site.banner.service;

import com.sunset.cms.author.site.banner.dto.response.BannerResponse;

import com.sunset.cms.author.site.banner.dto.request.BannerUpsertRequest;
import com.sunset.cms.author.site.banner.dto.request.BannerListRequest;
import com.sunset.cms.author.site.banner.dto.row.BannerRow;
import com.sunset.cms.author.site.banner.mapper.BannerMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * BannerService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class BannerService {
    private final BannerMapper bannerMapper;

    @Transactional(readOnly = true)
    public List<BannerResponse> list(BannerListRequest filter) {
        BannerListRequest normalized = new BannerListRequest(
                CommonUtil.blankToNull(filter.title()),
                CommonUtil.blankToNull(filter.placementCode()),
                CommonUtil.blankToNull(filter.imageUrl()),
                CommonUtil.blankToNull(filter.bodyHtml()),
                CommonUtil.blankToNull(filter.linkUrl()),
                CommonUtil.blankToNull(filter.targetWindow()),
                filter.sortOrder(),
                filter.active(),
                CommonUtil.blankToNull(filter.sortBy()),
                CommonUtil.blankToNull(filter.sortDir()));
        List<BannerRow> rows = bannerMapper.selectBanners(normalized);
        return BannerResponse.fromList(rows != null ? rows : List.of());
    }

    @Transactional(readOnly = true)
    public BannerResponse get(long id) {
        BannerRow row = bannerMapper.selectBanner(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return BannerResponse.from(row);
    }

    @Transactional
    public boolean create(BannerUpsertRequest body, Authentication authentication) {
        return bannerMapper.insertBanner(body, requireUserId(authentication)) > 0;
    }

    @Transactional
    public boolean update(long id, BannerUpsertRequest body, Authentication authentication) {
        if (bannerMapper.updateBanner(id, body, requireUserId(authentication)) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    @Transactional
    public boolean delete(long id) {
        if (bannerMapper.deleteBanner(id) <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return true;
    }

    private static String requireUserId(Authentication authentication) {
        UserPrincipal principal = AuthUtil.requirePrincipal(authentication, UserPrincipal.class, "인증 정보를 확인할 수 없습니다.");
        return principal.userId();
    }
}
