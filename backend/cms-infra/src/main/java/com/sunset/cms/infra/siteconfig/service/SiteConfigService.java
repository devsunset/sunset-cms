package com.sunset.cms.infra.siteconfig.service;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteFeatureSettingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import java.time.Duration;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 브랜딩·기능 토글·처리방침의 공유 조회 서비스.
 *
 * <p>Author와 Publish가 별도 프로세스라 저장 직후 상대 프로세스 캐시를
 * 비울 수 없다. 그래서 스냅샷 캐시 TTL을 5초로 짧게 잡아, 관리자 저장 후
 * 최대 5초 안에 공개 화면·API 게이트에 반영되게 한다. 같은 프로세스 안의
 * 저장은 {@link #invalidate()}로 즉시 반영된다.</p>
 *
 * <p>테이블이 아직 없거나(마이그레이션 전) 조회가 실패하면 기본값(브랜딩
 * 없음=환경변수 폴백, 기능 전부 켜짐)으로 동작해 공개 화면이 깨지지 않는다.
 * 단, 게이트 판정({@link #isEnabled})의 실패 폴백이 "켜짐"인 점은 의도한
 * 것이다. 설정 조회 장애로 사이트 기능 전체가 꺼지는 쪽이 더 나쁘다.</p>
 */
@Service
@RequiredArgsConstructor
public class SiteConfigService {

    static final Duration CACHE_TTL = Duration.ofSeconds(5);

    private final SiteConfigMapper siteConfigMapper;
    private final AtomicReference<Snapshot> cache = new AtomicReference<>();

    private record Snapshot(
            SiteBrandingInternalResponse branding,
            Map<SiteFeature, Boolean> features,
            PrivacyPolicyInternalResponse privacyPolicy,
            long loadedAtMillis) {
    }

    public SiteBrandingInternalResponse branding() {
        return snapshot().branding();
    }

    public PrivacyPolicyInternalResponse privacyPolicy() {
        return snapshot().privacyPolicy();
    }

    /** 행이 없으면 켜진 것으로 본다. */
    public boolean isEnabled(SiteFeature feature) {
        return snapshot().features().getOrDefault(feature, Boolean.TRUE);
    }

    /** 꺼진 기능이면 403(SITE-001). 공개 API 게이트에서 쓴다. */
    public void requireEnabled(SiteFeature feature) {
        if (!isEnabled(feature)) {
            throw new BusinessException(ErrorCode.SITE_FEATURE_DISABLED);
        }
    }

    public Map<SiteFeature, Boolean> featureStates() {
        Map<SiteFeature, Boolean> states = new EnumMap<>(SiteFeature.class);
        for (SiteFeature feature : SiteFeature.values()) {
            states.put(feature, isEnabled(feature));
        }
        return states;
    }

    /** 같은 프로세스에서 저장한 뒤 호출해 즉시 반영한다. */
    public void invalidate() {
        cache.set(null);
    }

    private Snapshot snapshot() {
        Snapshot current = cache.get();
        long now = System.currentTimeMillis();
        if (current != null && now - current.loadedAtMillis() < CACHE_TTL.toMillis()) {
            return current;
        }
        Snapshot loaded = load(now);
        cache.set(loaded);
        return loaded;
    }

    private Snapshot load(long now) {
        try {
            SiteBrandingInternalResponse branding = siteConfigMapper.selectBranding();
            Map<SiteFeature, Boolean> features = new EnumMap<>(SiteFeature.class);
            List<SiteFeatureSettingInternalResponse> rows = siteConfigMapper.selectFeatureSettings();
            if (rows != null) {
                for (SiteFeatureSettingInternalResponse row : rows) {
                    SiteFeature.fromCode(row.featureCode())
                            .ifPresent(feature -> features.put(feature, row.enabled()));
                }
            }
            PrivacyPolicyInternalResponse policy = siteConfigMapper.selectPrivacyPolicy();
            return new Snapshot(branding, features, policy, now);
        } catch (RuntimeException e) {
            // 마이그레이션 전·DB 일시 장애: 기본값으로 폴백하되 캐시는 짧게만 유지된다.
            return new Snapshot(null, Map.of(), null, now);
        }
    }
}
