package com.sunset.cms.author.system.setting.service;

import com.sunset.cms.author.system.setting.dto.response.SiteFeatureSettingResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.response.SiteFeatureSettingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 사이트 설정 토글 저장 서비스.
 *
 * <p>토글 대상은 {@link SiteFeature}에 정의된 실제 기능뿐이다. 끄면 공개
 * API 게이트와 공개 화면 진입점이 함께 막히며, 반영은 최대 5초(공유 캐시
 * TTL) 안에 이뤄진다.</p>
 */
@Service
@RequiredArgsConstructor
public class SiteSettingService {

    private final SiteConfigMapper siteConfigMapper;
    private final SiteConfigService siteConfigService;

    @Transactional(readOnly = true)
    public List<SiteFeatureSettingResponse> list() {
        Map<SiteFeature, SiteFeatureSettingInternalResponse> rows = new EnumMap<>(SiteFeature.class);
        for (SiteFeatureSettingInternalResponse row : siteConfigMapper.selectFeatureSettings()) {
            SiteFeature.fromCode(row.featureCode()).ifPresent(feature -> rows.put(feature, row));
        }
        return java.util.Arrays.stream(SiteFeature.values())
                .map(feature -> toResponse(feature, rows.get(feature)))
                .toList();
    }

    @Transactional
    public SiteFeatureSettingResponse update(String featureCode, boolean enabled, String actorUserId) {
        SiteFeature feature = SiteFeature.fromCode(featureCode)
                .orElseThrow(() -> new BusinessException(ErrorCode.SITE_FEATURE_UNKNOWN));
        siteConfigMapper.upsertFeatureSetting(feature.name(), enabled, actorUserId);
        siteConfigService.invalidate();
        SiteFeatureSettingInternalResponse row = siteConfigMapper.selectFeatureSettings().stream()
                .filter(candidate -> feature.name().equals(candidate.featureCode()))
                .findFirst()
                .orElse(null);
        return toResponse(feature, row);
    }

    private SiteFeatureSettingResponse toResponse(
            SiteFeature feature, SiteFeatureSettingInternalResponse row) {
        return new SiteFeatureSettingResponse(
                feature.name(),
                feature.label(),
                feature.description(),
                effectOf(feature),
                row == null || row.enabled(),
                row == null ? null : row.updatedBy(),
                row == null ? null : row.updatedAt());
    }

    private String effectOf(SiteFeature feature) {
        return switch (feature) {
            case SEARCH -> "끄면 공개 검색 화면 진입점이 사라지고 검색 API가 403으로 막힙니다.";
            case BANNER -> "끄면 공개 화면 배너가 모두 숨겨지고 노출·클릭 기록도 중단됩니다.";
            case POPUP -> "끄면 공개 화면 팝업이 표시되지 않습니다.";
            case SITEMAP -> "끄면 사이트맵 페이지와 sitemap.xml이 404로 막힙니다.";
            case EXTERNAL_API -> "끄면 외부 연동 API가 API 키가 맞아도 403으로 막힙니다.";
            case CONSENT_BANNER -> "끄면 동의 배너가 표시되지 않습니다. 처리방침 페이지와 동의 철회는 계속 동작합니다.";
        };
    }
}
