package com.sunset.cms.infra.siteconfig.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteFeatureSettingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import java.util.List;
import org.junit.jupiter.api.Test;

/** 공유 사이트 설정 캐시·게이트 판정 테스트. */
class SiteConfigServiceTest {

    private final SiteConfigMapper mapper = mock(SiteConfigMapper.class);
    private final SiteConfigService service = new SiteConfigService(mapper);

    @Test
    void missingRowsFallBackToEnabledAndNoBranding() {
        when(mapper.selectBranding()).thenReturn(null);
        when(mapper.selectFeatureSettings()).thenReturn(List.of());
        when(mapper.selectPrivacyPolicy()).thenReturn(null);

        assertThat(service.branding()).isNull();
        assertThat(service.privacyPolicy()).isNull();
        for (SiteFeature feature : SiteFeature.values()) {
            assertThat(service.isEnabled(feature)).isTrue();
        }
    }

    @Test
    void disabledFeatureBlocksRequireEnabled() {
        when(mapper.selectFeatureSettings()).thenReturn(List.of(
                new SiteFeatureSettingInternalResponse("SEARCH", false, "admin", null),
                new SiteFeatureSettingInternalResponse("UNKNOWN_CODE", false, "admin", null)));

        assertThat(service.isEnabled(SiteFeature.SEARCH)).isFalse();
        assertThat(service.isEnabled(SiteFeature.BANNER)).isTrue();
        assertThatThrownBy(() -> service.requireEnabled(SiteFeature.SEARCH))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.SITE_FEATURE_DISABLED);
    }

    @Test
    void snapshotIsCachedUntilInvalidate() {
        when(mapper.selectBranding()).thenReturn(new SiteBrandingInternalResponse(
                "첫 이름", null, null, null, null, null, "admin", null));
        when(mapper.selectFeatureSettings()).thenReturn(List.of());
        when(mapper.selectPrivacyPolicy()).thenReturn(new PrivacyPolicyInternalResponse(
                1, "처리방침", "본문", "배너", null, true, "admin", null));

        assertThat(service.branding().siteName()).isEqualTo("첫 이름");
        assertThat(service.branding().siteName()).isEqualTo("첫 이름");
        verify(mapper, times(1)).selectBranding();

        when(mapper.selectBranding()).thenReturn(new SiteBrandingInternalResponse(
                "바뀐 이름", null, null, null, null, null, "admin", null));
        // 캐시 TTL 안에서는 옛 값을 보지만, 저장 쪽 invalidate 후에는 즉시 반영된다.
        assertThat(service.branding().siteName()).isEqualTo("첫 이름");
        service.invalidate();
        assertThat(service.branding().siteName()).isEqualTo("바뀐 이름");
    }

    @Test
    void mapperFailureFallsBackToDefaults() {
        when(mapper.selectBranding()).thenThrow(new RuntimeException("table missing"));

        assertThat(service.branding()).isNull();
        assertThat(service.isEnabled(SiteFeature.SEARCH)).isTrue();
    }
}
