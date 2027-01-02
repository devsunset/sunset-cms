package com.sunset.cms.publish.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.request.ConsentRecordInsertInternalRequest;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.infra.storage.ObjectStorage;
import com.sunset.cms.publish.site.dto.request.ConsentRecordRequest;
import java.time.OffsetDateTime;
import java.util.EnumMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** 공개 설정 조회와 동의 기록 규칙 테스트. */
class PublicSiteConfigServiceTest {

    private final SiteConfigService siteConfigService = mock(SiteConfigService.class);
    private final SiteConfigMapper mapper = mock(SiteConfigMapper.class);
    private final ObjectStorage storage = mock(ObjectStorage.class);
    private final PublicSiteConfigService service =
            new PublicSiteConfigService(siteConfigService, mapper, storage);

    private PrivacyPolicyInternalResponse policy(int version, boolean published) {
        return new PrivacyPolicyInternalResponse(
                version, "개인정보 처리방침", "본문", "배너 문구", null, published,
                "admin", OffsetDateTime.now());
    }

    @Test
    void configReflectsBrandingFeaturesAndConsent() {
        when(siteConfigService.branding()).thenReturn(new SiteBrandingInternalResponse(
                "우리 사이트", "branding/logo.png", "image/png", null, null, "#123ABC",
                "admin", OffsetDateTime.now()));
        Map<SiteFeature, Boolean> features = new EnumMap<>(SiteFeature.class);
        for (SiteFeature feature : SiteFeature.values()) {
            features.put(feature, feature != SiteFeature.SEARCH);
        }
        when(siteConfigService.featureStates()).thenReturn(features);
        when(siteConfigService.privacyPolicy()).thenReturn(policy(3, true));
        when(siteConfigService.isEnabled(SiteFeature.CONSENT_BANNER)).thenReturn(true);

        var result = service.config();

        assertThat(result.branding().siteName()).isEqualTo("우리 사이트");
        assertThat(result.branding().hasLogo()).isTrue();
        assertThat(result.branding().hasFavicon()).isFalse();
        assertThat(result.features()).containsEntry("SEARCH", false)
                .containsEntry("BANNER", true);
        assertThat(result.consent().bannerEnabled()).isTrue();
        assertThat(result.consent().policyVersion()).isEqualTo(3);
    }

    @Test
    void unpublishedPolicyHidesBannerAndPolicyPage() {
        when(siteConfigService.privacyPolicy()).thenReturn(policy(1, false));

        assertThatThrownBy(service::privacyPolicy)
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Test
    void grantRecordsHashedVisitorAndIp() {
        when(siteConfigService.privacyPolicy()).thenReturn(policy(2, true));

        boolean recorded = service.recordConsent(
                new ConsentRecordRequest("visitor-key-123456", "GRANT", 2),
                "203.0.113.10", "Mozilla/5.0");

        assertThat(recorded).isTrue();
        ArgumentCaptor<ConsentRecordInsertInternalRequest> captor =
                ArgumentCaptor.forClass(ConsentRecordInsertInternalRequest.class);
        verify(mapper).insertConsentRecord(captor.capture());
        assertThat(captor.getValue().visitorKeyHash())
                .hasSize(64)
                .doesNotContain("visitor-key");
        assertThat(captor.getValue().ipHash()).hasSize(64).doesNotContain("203.0.113");
        assertThat(captor.getValue().policyVersion()).isEqualTo(2);
    }

    @Test
    void staleVersionGrantIsRejectedButWithdrawAlwaysRecorded() {
        when(siteConfigService.privacyPolicy()).thenReturn(policy(3, true));

        assertThatThrownBy(() -> service.recordConsent(
                        new ConsentRecordRequest("visitor-key-123456", "GRANT", 2),
                        "203.0.113.10", "Mozilla/5.0"))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_INPUT);
        verify(mapper, never()).insertConsentRecord(any());

        // 철회는 옛 버전에 대한 것이어도 항상 받아 현재 버전으로 기록한다.
        assertThat(service.recordConsent(
                        new ConsentRecordRequest("visitor-key-123456", "WITHDRAW", 1),
                        null, null))
                .isTrue();
        ArgumentCaptor<ConsentRecordInsertInternalRequest> captor =
                ArgumentCaptor.forClass(ConsentRecordInsertInternalRequest.class);
        verify(mapper).insertConsentRecord(captor.capture());
        assertThat(captor.getValue().action()).isEqualTo("WITHDRAW");
        assertThat(captor.getValue().policyVersion()).isEqualTo(3);
        assertThat(captor.getValue().ipHash()).isNull();
    }

    @Test
    void missingLogoFileIsNotFound() {
        when(siteConfigService.branding()).thenReturn(null);

        assertThatThrownBy(service::logoFile)
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }
}
